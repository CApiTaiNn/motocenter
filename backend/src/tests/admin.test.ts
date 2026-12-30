import { describe, it, expect, beforeEach } from 'vitest'
import request from 'supertest'
import jwt from 'jsonwebtoken'
import app from '../app'
import User from '../models/User'
import Post from '../models/Post'
import Brand from '../models/Brand'
import { PostCategory } from '../constants/PostCategory'

const cookieFor = (id: string, email: string) =>
  `accessToken=${jwt.sign({ id, email }, process.env.JWT_SECRET!)}`

describe('Admin back office', () => {
  let adminId: string
  let adminCookie: string
  let riderId: string
  let riderCookie: string

  beforeEach(async () => {
    const admin = await User.create({
      firstname: 'Ad',
      lastname: 'Min',
      pseudo: 'root',
      email: 'admin@test.com',
      password: 'x',
      isAdmin: true
    })
    const rider = await User.create({
      firstname: 'Jo',
      lastname: 'Rider',
      pseudo: 'jo',
      email: 'jo@test.com',
      password: 'x',
      createdAt: new Date('2020-01-01')
    })
    adminId = admin._id.toString()
    riderId = rider._id.toString()
    adminCookie = cookieFor(adminId, admin.email)
    riderCookie = cookieFor(riderId, rider.email)
  })

  describe('GET /api/v1/admin/summary', () => {
    it('counts everything and only what is new since the given date', async () => {
      const brand = await Brand.create({ name: 'Honda', icon: 'h.svg' })
      await Post.create({
        title: 'Old',
        content: 'c',
        user: riderId,
        brand: { _id: brand._id, name: brand.name, icon: brand.icon },
        category: PostCategory.RACING,
        createdAt: new Date('2020-01-01')
      })

      const since = new Date(Date.now() - 60_000).toISOString()
      const res = await request(app)
        .get(`/api/v1/admin/summary?since=${since}`)
        .set('Cookie', adminCookie)

      expect(res.status).toBe(200)
      expect(res.body).toEqual({ users: 2, motorcycles: 0, newUsers: 1, newPosts: 0 })
    })

    it('rejects a bad date and non-admins', async () => {
      const bad = await request(app).get('/api/v1/admin/summary?since=nope').set('Cookie', adminCookie)
      expect(bad.status).toBe(400)

      const rider = await request(app).get('/api/v1/admin/summary').set('Cookie', riderCookie)
      expect(rider.status).toBe(403)
    })
  })

  describe('DELETE /api/v1/users/:id', () => {
    it('lets an admin delete a rider and hands their posts to the placeholder', async () => {
      const brand = await Brand.create({ name: 'Honda', icon: 'h.svg' })
      const post = await Post.create({
        title: 'Hello',
        content: 'c',
        user: riderId,
        brand: { _id: brand._id, name: brand.name, icon: brand.icon },
        category: PostCategory.RACING
      })

      const res = await request(app).delete(`/api/v1/users/${riderId}`).set('Cookie', adminCookie)

      expect(res.status).toBe(204)
      expect(await User.findById(riderId)).toBeNull()
      const kept = await Post.findById(post._id)
      expect(kept?.user?.toString()).not.toBe(riderId)
    })

    it('protects admins, the admin themselves and system accounts', async () => {
      const otherAdmin = await User.create({
        firstname: 'B',
        lastname: 'C',
        pseudo: 'admin2',
        email: 'a2@test.com',
        password: 'x',
        isAdmin: true
      })
      const system = await User.create({
        firstname: 'Perforum',
        lastname: 'Officiel',
        pseudo: 'Perforum',
        email: 'system@perforum.invalid',
        password: 'x'
      })

      for (const id of [adminId, otherAdmin._id.toString(), system._id.toString()]) {
        const res = await request(app).delete(`/api/v1/users/${id}`).set('Cookie', adminCookie)
        expect(res.status).toBe(403)
        expect(res.body.code).toBe('PROTECTED_ACCOUNT')
      }
      expect(await User.countDocuments()).toBe(4)
    })

    it('refuses non-admins and unknown ids', async () => {
      const rider = await request(app).delete(`/api/v1/users/${adminId}`).set('Cookie', riderCookie)
      expect(rider.status).toBe(403)

      const missing = await request(app)
        .delete('/api/v1/users/64b7f0000000000000000000')
        .set('Cookie', adminCookie)
      expect(missing.status).toBe(404)

      const invalid = await request(app).delete('/api/v1/users/nope').set('Cookie', adminCookie)
      expect(invalid.status).toBe(400)
    })
  })
})
