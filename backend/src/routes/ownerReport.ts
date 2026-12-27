import { type Request, Response, Router } from 'express'
import { isValidObjectId } from 'mongoose'
import Motorcycle from '../models/Motorcycle'
import OwnerReport from '../models/OwnerReport'
import { REPORT_STATUSES } from '../types/ownerReport'
import { attachOne, attachUser } from '../utils/attach'
import { authenticateToken, getAuthUser, requireAdmin } from '../utils/auth'
import { HttpError } from '../utils/errors'
import { ADMIN_MAX_LIMIT, type ReqQuery } from '../utils/find'
import { fetchList } from '../utils/list'
import { makeRateLimiter } from '../utils/rateLimit'
import { optionalString, requireOneOf } from '../utils/validate'

const router = Router()

const MAX_TEXT_LENGTH = 500
const MAX_MODEL_LENGTH = 80
const MAX_PUBLIC_REVIEWS = 20

const DUPLICATE_KEY = 11000
const isDuplicate = (error: unknown) =>
  (error as { code?: number })?.code === DUPLICATE_KEY

// Bounds keep typos (48 instead of 4.8 L) out of the averages.
const optionalNumber = (
  value: unknown,
  field: string,
  min: number,
  max: number
): number | undefined => {
  if (value === undefined || value === null) return undefined
  if (typeof value !== 'number' || !(value >= min && value <= max)) {
    throw new HttpError(400, `${field} must be between ${min} and ${max}`)
  }
  return value
}

const optionalText = (value: unknown, field: string, max: number) => {
  const text = optionalString(value, field)?.trim()
  if (text && text.length > max) {
    throw new HttpError(400, `${field} must be at most ${max} characters`)
  }
  return text || undefined
}

const readFigures = (body: Record<string, unknown>) => {
  const figures = {
    consumption: optionalNumber(body.consumption, 'consumption', 1, 25),
    mileage: optionalNumber(body.mileage, 'mileage', 0, 500_000),
    maintenanceCost: optionalNumber(
      body.maintenanceCost,
      'maintenanceCost',
      0,
      10_000
    ),
    pros: optionalText(body.pros, 'pros', MAX_TEXT_LENGTH),
    cons: optionalText(body.cons, 'cons', MAX_TEXT_LENGTH)
  }
  // The mileage alone says nothing about the motorcycle.
  const useful = [
    figures.consumption,
    figures.maintenanceCost,
    figures.pros,
    figures.cons
  ]
  if (useful.every((value) => value === undefined)) {
    throw new HttpError(400, 'At least one figure or opinion is required')
  }
  return figures
}

/**
 * @openapi
 * /owner-reports:
 *   post:
 *     summary: Envoyer (ou remplacer) son retour de propriétaire sur une moto
 *     description: Un seul retour par moto et par personne. Il reste en attente jusqu'à sa validation par un administrateur.
 *     tags:
 *       - OwnerReports
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               motorcycle:
 *                 type: string
 *                 description: ID de la moto (ou requestedModel si elle n'est pas sur le site)
 *               requestedModel:
 *                 type: string
 *               consumption:
 *                 type: number
 *                 description: L/100 km
 *               mileage:
 *                 type: number
 *                 description: Kilométrage
 *               maintenanceCost:
 *                 type: number
 *                 description: Euros par an
 *               pros:
 *                 type: string
 *               cons:
 *                 type: string
 *     responses:
 *       201:
 *         description: Retour enregistré, en attente de validation
 *       400:
 *         description: Données invalides
 *       401:
 *         description: Non authentifié
 *       404:
 *         description: Moto non trouvée
 */
router.post(
  '/',
  makeRateLimiter(20),
  authenticateToken,
  async (req: Request, res: Response) => {
    const { id: userId } = getAuthUser(req)
    const body = (req.body ?? {}) as Record<string, unknown>
    const figures = readFigures(body)

    let target: { motorcycle: string } | { requestedModel: string }
    if (body.motorcycle !== undefined) {
      const motorcycle = body.motorcycle
      if (typeof motorcycle !== 'string' || !isValidObjectId(motorcycle)) {
        return res.status(400).json({ error: 'Invalid motorcycle' })
      }
      if (!(await Motorcycle.exists({ _id: motorcycle, is_public: true }))) {
        return res.status(404).json({ error: 'Motorcycle not found' })
      }
      target = { motorcycle }
    } else {
      const requestedModel = optionalText(
        body.requestedModel,
        'requestedModel',
        MAX_MODEL_LENGTH
      )
      if (!requestedModel) {
        return res.status(400).json({ error: 'motorcycle is required' })
      }
      target = { requestedModel }
    }

    // Sending again replaces the previous report, which is then reviewed again.
    // Fields left empty are removed, not kept from the earlier version.
    const entries = Object.entries(figures)
    const set = Object.fromEntries(entries.filter(([, v]) => v !== undefined))
    const unset = Object.fromEntries(
      entries.filter(([, v]) => v === undefined).map(([key]) => [key, 1])
    )
    const save = () =>
      OwnerReport.findOneAndUpdate(
        {
          ...target,
          user: userId,
          // An approved report already linked to a motorcycle is not a request
          ...('requestedModel' in target
            ? { motorcycle: { $exists: false } }
            : {})
        },
        {
          $set: { ...set, status: 'pending', createdAt: new Date() },
          $unset: unset
        },
        { upsert: true, returnDocument: 'after' }
      )
    // Two simultaneous submissions can both try to insert: the second one then
    // finds the first and updates it.
    const report = await save().catch((error) => {
      if (isDuplicate(error)) return save()
      throw error
    })
    res.status(201).json({ _id: report._id })
  }
)

/**
 * @openapi
 * /owner-reports/mine/{motorcycleId}:
 *   get:
 *     summary: Récupérer son propre retour sur une moto
 *     tags:
 *       - OwnerReports
 *     parameters:
 *       - in: path
 *         name: motorcycleId
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Le retour, ou null s'il n'y en a pas
 *       401:
 *         description: Non authentifié
 */
router.get(
  '/mine/:motorcycleId',
  authenticateToken,
  async (req: Request<{ motorcycleId: string }>, res: Response) => {
    const { motorcycleId } = req.params
    if (!isValidObjectId(motorcycleId)) {
      return res.status(404).json({ error: 'Motorcycle not found' })
    }
    const report = await OwnerReport.findOne({
      user: getAuthUser(req).id,
      motorcycle: motorcycleId
    }).select('-user')
    res.status(200).json({ report })
  }
)

/**
 * @openapi
 * /owner-reports/motorcycle/{motorcycleId}:
 *   get:
 *     summary: Moyennes et avis des propriétaires d'une moto (retours validés)
 *     tags:
 *       - OwnerReports
 *     parameters:
 *       - in: path
 *         name: motorcycleId
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Moyennes, nombre de retours et derniers avis
 *       404:
 *         description: Moto non trouvée
 */
router.get(
  '/motorcycle/:motorcycleId',
  async (req: Request<{ motorcycleId: string }>, res: Response) => {
    const { motorcycleId } = req.params
    const motorcycle = isValidObjectId(motorcycleId)
      ? await Motorcycle.findOne({ _id: motorcycleId, is_public: true }).select('_id')
      : null
    if (!motorcycle) {
      return res.status(404).json({ error: 'Motorcycle not found' })
    }

    const approved = { motorcycle: motorcycle._id, status: 'approved' as const }
    const count = (field: string) => ({
      $sum: { $cond: [{ $isNumber: `$${field}` }, 1, 0] }
    })
    const [[stats], reviews] = await Promise.all([
      OwnerReport.aggregate([
        { $match: approved },
        {
          $group: {
            _id: null,
            count: { $sum: 1 },
            consumption: { $avg: '$consumption' },
            consumptionCount: count('consumption'),
            maintenanceCost: { $avg: '$maintenanceCost' },
            maintenanceCostCount: count('maintenanceCost'),
            mileage: { $avg: '$mileage' },
            mileageCount: count('mileage')
          }
        }
      ]),
      OwnerReport.find({
        ...approved,
        $or: [{ pros: { $exists: true } }, { cons: { $exists: true } }]
      })
        .select('user mileage pros cons createdAt')
        .sort({ createdAt: -1 })
        .limit(MAX_PUBLIC_REVIEWS)
        .lean()
    ])
    await attachUser(reviews, 'user')

    // $avg only skips missing values, so each average has its own count.
    const average = (field: 'consumption' | 'maintenanceCost' | 'mileage') =>
      stats?.[`${field}Count`]
        ? { average: stats[field], count: stats[`${field}Count`] }
        : null
    res.status(200).json({
      count: stats?.count ?? 0,
      consumption: average('consumption'),
      maintenanceCost: average('maintenanceCost'),
      mileage: average('mileage'),
      reviews
    })
  }
)

/**
 * @openapi
 * /owner-reports:
 *   get:
 *     summary: Lister les retours de propriétaires (administrateurs)
 *     tags:
 *       - OwnerReports
 *     parameters:
 *       - in: query
 *         name: filter
 *         schema:
 *           type: string
 *         description: Filtre JSON sur status ou motorcycle
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *       - in: query
 *         name: skip
 *         schema:
 *           type: integer
 *     responses:
 *       200:
 *         description: Liste des retours
 *       403:
 *         description: Accès réservé aux administrateurs
 */
router.get(
  '/',
  authenticateToken,
  requireAdmin,
  async (req: Request<unknown, unknown, unknown, ReqQuery>, res: Response) => {
    const reports = await fetchList(
      OwnerReport,
      { ...req.query, project: 'all' },
      { filterable: ['status', 'motorcycle'], maxLimit: ADMIN_MAX_LIMIT },
      {
        lean: true,
        attach: async (docs) => {
          await attachUser(docs, 'user')
          await attachOne(docs, 'motorcycle', Motorcycle, 'name year brand')
        }
      }
    )
    res.status(200).json({ reports })
  }
)

/**
 * @openapi
 * /owner-reports/{id}:
 *   patch:
 *     summary: Valider ou refuser un retour (administrateurs)
 *     tags:
 *       - OwnerReports
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [status]
 *             properties:
 *               status:
 *                 type: string
 *                 enum: [pending, approved, rejected]
 *               motorcycle:
 *                 type: string
 *                 description: Moto à associer, obligatoire pour valider un modèle absent du site
 *     responses:
 *       204:
 *         description: Retour mis à jour
 *       400:
 *         description: Statut invalide ou moto manquante
 *       404:
 *         description: Retour non trouvé
 *       409:
 *         description: Cette personne a déjà un retour sur cette moto
 */
router.patch(
  '/:id',
  authenticateToken,
  requireAdmin,
  async (req: Request<{ id: string }>, res: Response) => {
    const status = requireOneOf(req.body?.status, REPORT_STATUSES, 'status')
    const report = isValidObjectId(req.params.id)
      ? await OwnerReport.findById(req.params.id)
      : null
    if (!report) return res.status(404).json({ error: 'Report not found' })

    const { motorcycle } = req.body
    if (motorcycle !== undefined) {
      if (
        typeof motorcycle !== 'string' ||
        !isValidObjectId(motorcycle) ||
        !(await Motorcycle.exists({ _id: motorcycle }))
      ) {
        return res.status(400).json({ error: 'Invalid motorcycle' })
      }
      report.set('motorcycle', motorcycle)
    }
    if (status === 'approved' && !report.motorcycle) {
      return res
        .status(400)
        .json({ error: 'A motorcycle is required to approve this report' })
    }

    report.status = status
    try {
      await report.save()
    } catch (error) {
      if (isDuplicate(error)) {
        return res
          .status(409)
          .json({ error: 'This rider already has a report for this motorcycle' })
      }
      throw error
    }
    res.status(204).end()
  }
)

export default router
