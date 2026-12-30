import 'dotenv/config'
import mongoose from 'mongoose'
import seedCatalogue from '../seed/catalogue'

// Adds the reference catalogue to an existing DB without wiping it.
// Run with: npm run seed:catalogue
async function main() {
  if (!process.env.MONGO_URI) throw new Error('MONGO_URI is not set')
  await mongoose.connect(process.env.MONGO_URI)
  try {
    await seedCatalogue()
  } finally {
    await mongoose.disconnect()
  }
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
