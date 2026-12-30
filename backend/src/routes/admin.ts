import { type Request, type Response, Router } from 'express'
import User from '../models/User'
import Motorcycle from '../models/Motorcycle'
import Post from '../models/Post'
import { authenticateToken, requireAdmin } from '../utils/auth'

const router = Router()

/**
 * @openapi
 * /admin/summary:
 *   get:
 *     summary: Compteurs du tableau de bord admin
 *     tags:
 *       - Admin
 *     parameters:
 *       - in: query
 *         name: since
 *         schema:
 *           type: string
 *           format: date-time
 *         description: Début de la période des compteurs « nouveaux » (minuit local du client). Par défaut, minuit UTC.
 *     responses:
 *       200:
 *         description: Compteurs
 *       400:
 *         description: Date invalide
 *       403:
 *         description: Accès réservé aux administrateurs
 */
router.get('/summary', authenticateToken, requireAdmin, async (req: Request, res: Response) => {
  // The client sends its own midnight, so "today" matches the admin's time zone.
  let since = new Date()
  since.setUTCHours(0, 0, 0, 0)
  if (req.query.since !== undefined) {
    since = new Date(String(req.query.since))
    if (Number.isNaN(since.getTime())) {
      return res.status(400).json({ error: 'Invalid since date' })
    }
  }

  const [users, motorcycles, newUsers, newPosts] = await Promise.all([
    User.countDocuments(),
    Motorcycle.countDocuments(),
    User.countDocuments({ createdAt: { $gte: since } }),
    Post.countDocuments({ createdAt: { $gte: since } })
  ])
  res.status(200).json({ users, motorcycles, newUsers, newPosts })
})

export default router
