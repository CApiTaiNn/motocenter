import { describe, it, expect, beforeEach } from 'vitest'
import request from 'supertest'
import jwt from 'jsonwebtoken'
import app from '../app'
import Brand from '../models/Brand'
import Motorcycle, { MotorcycleCategory } from '../models/Motorcycle'
import OwnerReport from '../models/OwnerReport'
import User from '../models/User'

const URL = '/api/v1/owner-reports'

const createUser = async (pseudo: string, isAdmin = false) => {
  const user = await User.create({
    firstname: 'A',
    lastname: 'B',
    pseudo,
    email: `${pseudo}@test.com`,
    password: 'pass',
    isAdmin
  })
  const token = jwt.sign({ id: user._id.toString() }, process.env.JWT_SECRET!)
  return { id: user._id.toString(), cookie: `accessToken=${token}` }
}

const createMotorcycle = async (name: string, is_public = true) => {
  const brand = await Brand.create({ name: `Brand ${name}`, icon: 'b.svg' })
  const motorcycle = await Motorcycle.create({
    brand: { _id: brand._id, name: brand.name, icon: brand.icon },
    name,
    year: 2022,
    category: MotorcycleCategory.ROADSTER,
    engine_size: 689,
    horsePower: 73,
    torque: 67,
    weight: 184,
    price: 8000,
    is_public
  })
  return motorcycle._id.toString()
}

describe('Owner report routes', () => {
  let rider: { id: string; cookie: string }
  let other: { id: string; cookie: string }
  let admin: { id: string; cookie: string }
  let moto: string

  beforeEach(async () => {
    await OwnerReport.init()
    rider = await createUser('rider')
    other = await createUser('other')
    admin = await createUser('admin', true)
    moto = await createMotorcycle('MT-07')
  })

  const send = (cookie: string, body: object) =>
    request(app).post(URL).set('Cookie', cookie).send(body)
  const review = (id: string, body: object, cookie = admin.cookie) =>
    request(app).patch(`${URL}/${id}`).set('Cookie', cookie).send(body)
  const publicStats = (id = moto) => request(app).get(`${URL}/motorcycle/${id}`)

  describe('POST /', () => {
    it('requires an account', async () => {
      const res = await request(app).post(URL).send({ motorcycle: moto, consumption: 5 })
      expect(res.status).toBe(401)
    })

    it('stores the report as pending, whatever status or user is sent', async () => {
      const res = await send(rider.cookie, {
        motorcycle: moto,
        consumption: 4.8,
        status: 'approved',
        user: other.id
      })
      expect(res.status).toBe(201)
      const report = await OwnerReport.findById(res.body._id)
      expect(report?.status).toBe('pending')
      expect(report?.user?.toString()).toBe(rider.id)
    })

    it('replaces the previous report and sends it back to review', async () => {
      const first = await send(rider.cookie, { motorcycle: moto, consumption: 4.8, pros: 'Agile' })
      await review(first.body._id, { status: 'approved' })
      const second = await send(rider.cookie, { motorcycle: moto, consumption: 5.2 })

      expect(second.body._id).toBe(first.body._id)
      const reports = await OwnerReport.find()
      expect(reports).toHaveLength(1)
      expect(reports[0]).toMatchObject({ consumption: 5.2, status: 'pending' })
      expect(reports[0].pros).toBeUndefined()
    })

    it('keeps a single report when sent twice at once', async () => {
      const results = await Promise.all([
        send(rider.cookie, { motorcycle: moto, consumption: 5 }),
        send(rider.cookie, { motorcycle: moto, consumption: 5 })
      ])
      expect(results.map((r) => r.status)).toEqual([201, 201])
      expect(await OwnerReport.countDocuments()).toBe(1)
    })

    it.each([
      [{ consumption: 48 }],
      [{ consumption: '5' }],
      [{ consumption: { $gt: 0 } }],
      [{ maintenanceCost: -1 }],
      [{ mileage: 12000 }],
      [{ pros: 'x'.repeat(501) }],
      [{ pros: '   ' }],
      [{}]
    ])('rejects %j', async (figures) => {
      const res = await send(rider.cookie, { motorcycle: moto, ...figures })
      expect(res.status).toBe(400)
      expect(await OwnerReport.countDocuments()).toBe(0)
    })

    it('rejects an invalid, unknown or unpublished motorcycle', async () => {
      const draft = await createMotorcycle('Draft', false)
      const statuses = []
      for (const motorcycle of ['nope', { $ne: null }, '507f1f77bcf86cd799439011', draft]) {
        statuses.push((await send(rider.cookie, { motorcycle, consumption: 5 })).status)
      }
      expect(statuses).toEqual([400, 400, 404, 404])
      expect((await send(rider.cookie, { consumption: 5 })).status).toBe(400)
    })
  })

  describe('GET /mine/:motorcycleId', () => {
    it("returns only the caller's report", async () => {
      await send(rider.cookie, { motorcycle: moto, consumption: 4.8 })
      const mine = await request(app).get(`${URL}/mine/${moto}`).set('Cookie', rider.cookie)
      const theirs = await request(app).get(`${URL}/mine/${moto}`).set('Cookie', other.cookie)
      expect(mine.body.report.consumption).toBe(4.8)
      expect(theirs.body.report).toBeNull()
    })
  })

  describe('GET /motorcycle/:motorcycleId', () => {
    it('averages approved reports only, each figure with its own count', async () => {
      const a = await send(rider.cookie, { motorcycle: moto, consumption: 4, maintenanceCost: 300, pros: 'Agile' })
      const b = await send(other.cookie, { motorcycle: moto, consumption: 5 })
      await send(admin.cookie, { motorcycle: moto, consumption: 20, cons: 'secret' })
      await review(a.body._id, { status: 'approved' })
      await review(b.body._id, { status: 'approved' })

      const res = await publicStats()
      expect(res.body).toMatchObject({
        count: 2,
        consumption: { average: 4.5, count: 2 },
        maintenanceCost: { average: 300, count: 1 },
        mileage: null
      })
      expect(res.body.reviews).toHaveLength(1)
      expect(res.body.reviews[0].user).toEqual({ _id: rider.id, pseudo: 'rider' })
    })

    it('is empty without reports and 404 for a draft', async () => {
      expect((await publicStats()).body).toMatchObject({ count: 0, reviews: [] })
      expect((await publicStats(await createMotorcycle('Draft', false))).status).toBe(404)
    })
  })

  describe('admin review', () => {
    it('is closed to riders', async () => {
      const { body } = await send(rider.cookie, { motorcycle: moto, consumption: 5 })
      const list = await request(app).get(URL).set('Cookie', rider.cookie)
      expect(list.status).toBe(403)
      expect((await review(body._id, { status: 'approved' }, rider.cookie)).status).toBe(403)
    })

    it('lists reports by status with their author and motorcycle', async () => {
      await send(rider.cookie, { motorcycle: moto, consumption: 5 })
      const list = (status: string) =>
        request(app).get(URL).query({ filter: JSON.stringify({ status }) }).set('Cookie', admin.cookie)
      const pending = (await list('pending')).body.reports
      expect(pending).toHaveLength(1)
      expect(pending[0].user.pseudo).toBe('rider')
      expect(pending[0].motorcycle.name).toBe('MT-07')
      expect((await list('approved')).body.reports).toHaveLength(0)
    })

    it('needs a motorcycle to approve a model missing from the site', async () => {
      const { body } = await send(rider.cookie, { requestedModel: 'Voge 525', consumption: 4 })
      expect((await review(body._id, { status: 'approved' })).status).toBe(400)
      expect((await review(body._id, { status: 'approved', motorcycle: moto })).status).toBe(204)
      expect((await publicStats()).body.count).toBe(1)
    })

    it('refuses a second report from the same rider on a motorcycle', async () => {
      await send(rider.cookie, { motorcycle: moto, consumption: 5 })
      const { body } = await send(rider.cookie, { requestedModel: 'MT07', consumption: 4 })
      expect((await review(body._id, { status: 'approved', motorcycle: moto })).status).toBe(409)
    })

    it('rejects an unknown status or report', async () => {
      const { body } = await send(rider.cookie, { motorcycle: moto, consumption: 5 })
      expect((await review(body._id, { status: 'published' })).status).toBe(400)
      expect((await review('507f1f77bcf86cd799439011', { status: 'approved' })).status).toBe(404)
    })
  })

  describe('deletions', () => {
    it('keeps approved reports anonymously when the author leaves', async () => {
      const trail = await createMotorcycle('Tenere')
      for (const { cookie } of [rider, other]) {
        const { body } = await send(cookie, { motorcycle: moto, consumption: 5, pros: 'Agile' })
        await review(body._id, { status: 'approved' })
      }
      await send(rider.cookie, { motorcycle: trail, consumption: 6 })

      for (const { cookie } of [rider, other]) {
        const res = await request(app).delete('/api/v1/users/account').set('Cookie', cookie)
        expect(res.status).toBe(200)
      }
      const { body } = await publicStats()
      expect(body.count).toBe(2)
      expect(body.reviews.every((r: { user?: unknown }) => !r.user)).toBe(true)
      expect(await OwnerReport.countDocuments({ motorcycle: trail })).toBe(0)
    })

    it('removes the reports with their motorcycle', async () => {
      await send(rider.cookie, { motorcycle: moto, consumption: 5 })
      await request(app).delete(`/api/v1/motorcycles/${moto}`).set('Cookie', admin.cookie)
      expect(await OwnerReport.countDocuments()).toBe(0)
    })
  })
})
