import Brand, { toBrandSnapshot } from '../models/Brand'
import Motorcycle from '../models/Motorcycle'
import { CATALOGUE_BRANDS, CATALOGUE_MOTORCYCLES } from './data/catalogue'

// Idempotent : met à jour les fiches par (marque, modèle, année) sans toucher
// aux images, sons, posts ni compteurs déjà en base.
const seedCatalogue = async () => {
  for (const brand of CATALOGUE_BRANDS) {
    await Brand.updateOne({ name: brand.name }, { $setOnInsert: brand }, { upsert: true })
  }
  const brands = new Map((await Brand.find()).map((b) => [b.name, toBrandSnapshot(b)]))

  let created = 0
  for (const { brand, ...specs } of CATALOGUE_MOTORCYCLES) {
    const snapshot = brands.get(brand)
    if (!snapshot) throw new Error(`Marque "${brand}" introuvable`)
    const result = await Motorcycle.updateOne(
      { 'brand.name': brand, name: specs.name, year: specs.year },
      { $set: { ...specs, brand: snapshot, is_public: true } },
      { upsert: true }
    )
    created += result.upsertedCount
  }
  console.log(
    `Catalogue : ${created} motos créées, ${CATALOGUE_MOTORCYCLES.length - created} mises à jour`
  )
}

export default seedCatalogue
