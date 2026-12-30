import { describe, it, expect, beforeEach } from 'vitest'
import request from 'supertest'
import jwt from 'jsonwebtoken'
import app from '../app'
import User from '../models/User'
import Brand from '../models/Brand'
import Post from '../models/Post'
import Message from '../models/Message'
import { PostCategory } from '../constants/PostCategory'
import { checkContent } from '../utils/contentPolicy'

describe('checkContent', () => {
  it('lets clean text through', () => {
    expect(checkContent('Super balade dans le Vercors avec la MT-07', 'post')).toEqual({ valid: true })
    expect(checkContent('Contrôle technique OK, pneus neufs', 'review').valid).toBe(true)
  })

  it('rejects a banned word whatever the case or accents', () => {
    expect(checkContent('Quel CONNARD ce vendeur', 'review')).toEqual({ valid: false, word: 'connard' })
    expect(checkContent('espèce d’enculé', 'post')).toEqual({ valid: false, word: 'encule' })
  })

  it('does not flag words that only contain a banned word', () => {
    expect(checkContent('La conduite et la technique', 'post').valid).toBe(true)
    expect(checkContent('Un cône de signalisation', 'post').valid).toBe(true)
  })

  it('sees through letter swaps, stretched and spaced letters', () => {
    expect(checkContent('s4l0pe', 'review').valid).toBe(false)
    expect(checkContent('fuuuuck', 'review').valid).toBe(false)
    expect(checkContent('f u c k', 'review').valid).toBe(false)
    expect(checkContent('f.u.c.k off', 'review').valid).toBe(false)
  })

  it('rejects banned phrases', () => {
    expect(checkContent('Trou du cul !', 'post')).toEqual({ valid: false, word: 'trou du cul' })
  })

  it('finds long banned words inside a pseudo, but not innocent names', () => {
    expect(checkContent('xxSalopexx', 'pseudo').valid).toBe(false)
    expect(checkContent('xxSalopexx', 'post').valid).toBe(true)
    expect(checkContent('Monique74', 'pseudo').valid).toBe(true)
    expect(checkContent('ConnexionRider', 'pseudo').valid).toBe(true)
  })
})

describe('banned words in the API', () => {
  let authCookie: string
  let postId: string

  beforeEach(async () => {
    const user = await User.create({
      firstname: 'John',
      lastname: 'Doe',
      pseudo: 'johnd',
      email: 'john@test.com',
      password: 'pass'
    })
    const brand = await Brand.create({ name: 'Yamaha', icon: 'yamaha.svg' })
    const post = await Post.create({
      title: 'Titre',
      content: 'Contenu',
      user: user._id,
      brand: { _id: brand._id, name: brand.name, icon: brand.icon },
      category: PostCategory.RACING
    })
    postId = post._id.toString()
    const token = jwt.sign({ id: user._id.toString(), email: user.email }, process.env.JWT_SECRET!)
    authCookie = `accessToken=${token}`
  })

  it('refuses a post with a banned word', async () => {
    const res = await request(app)
      .post('/api/v1/posts')
      .set('Cookie', authCookie)
      .send({ title: 'Salut', content: 'bande de connards', category: PostCategory.RACING, brand: 'Yamaha' })

    expect(res.status).toBe(400)
    expect(res.body.code).toBe('BANNED_WORD')
    expect(await Post.countDocuments()).toBe(1)
  })

  it('refuses a post edit with a banned word', async () => {
    const res = await request(app)
      .put(`/api/v1/posts?filter=${JSON.stringify({ id: postId })}`)
      .set('Cookie', authCookie)
      .send({ title: 'fdp', content: 'ok', category: PostCategory.RACING, brand: 'Yamaha' })

    expect(res.status).toBe(400)
    expect(res.body.code).toBe('BANNED_WORD')
  })

  it('refuses a review with a banned word', async () => {
    const res = await request(app)
      .post('/api/v1/messages')
      .set('Cookie', authCookie)
      .send({ content: 'Moto de salope', reference: postId, referenceModel: 'Post' })

    expect(res.status).toBe(400)
    expect(res.body.code).toBe('BANNED_WORD')
    expect(await Message.countDocuments()).toBe(0)
  })

  it('refuses a sign-up or a pseudo change with a banned pseudo', async () => {
    const signup = await request(app).post('/api/v1/users/account').send({
      email: 'new@test.com',
      password: 'route-des-cretes-2026',
      firstname: 'A',
      lastname: 'B',
      pseudo: 'GrosConnard'
    })
    expect(signup.status).toBe(400)
    expect(signup.body.code).toBe('BANNED_WORD')

    const update = await request(app)
      .put('/api/v1/users/account')
      .set('Cookie', authCookie)
      .send({ pseudo: 'xxSalopexx' })
    expect(update.status).toBe(400)
    expect(update.body.code).toBe('BANNED_WORD')
  })
})
