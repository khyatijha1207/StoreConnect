import { connectDB, disconnectDB } from '../config/db.js';
import { env } from '../config/env.js';
import { Category } from '../models/index.js';
import { slugify } from '../utils/slug.js';

const CORE_CATEGORIES = [
  {
    name: 'Fresh Vegetables',
    description: 'Farm-fresh daily greens, tomatoes, onions, potatoes and seasonal veggies.',
    image: '/images/cat-vegetables.jpg',
    icon: 'Carrot',
    sortOrder: 1,
  },
  {
    name: 'Seasonal Fruits',
    description: 'Crisp apples, bananas, citrus, mangoes, grapes and juicy seasonal picks.',
    image: '/images/cat-fruits.jpg',
    icon: 'Apple',
    sortOrder: 2,
  },
  {
    name: 'Dairy & Eggs',
    description: 'Fresh milk, paneer, curd, butter, cheese and farm-fresh eggs.',
    image: '/images/cat-dairy.jpg',
    icon: 'Milk',
    sortOrder: 3,
  },
  {
    name: 'Rice, Dal & Atta',
    description: 'Basmati rice, toor dal, chana dal, rajma, wheat flour and daily staples.',
    image: '/images/cat-grains.jpg',
    icon: 'Wheat',
    sortOrder: 4,
  },
  {
    name: 'Oils & Spices',
    description: 'Cold-pressed cooking oils, ghee, turmeric, cumin, chili and masalas.',
    image: '/images/cat-spices.jpg',
    icon: 'Flame',
    sortOrder: 5,
  },
  {
    name: 'Snacks & Beverages',
    description: 'Dry fruits, oats, biscuits, honey, tea, coffee and refreshing juices.',
    image: '/images/cat-snacks.jpg',
    icon: 'Coffee',
    sortOrder: 6,
  },
];

async function seedCategories() {
  try {
    await connectDB(env.MONGO_URI);
    let inserted = 0;
    for (const cat of CORE_CATEGORIES) {
      const slug = slugify(cat.name);
      const exists = await Category.findOne({ slug });
      if (!exists) {
        await Category.create({ ...cat, slug, isActive: true });
        inserted += 1;
      }
    }
    console.log(`[Seed] Categories ready (${inserted} newly added, ${CORE_CATEGORIES.length - inserted} already existed).`);
  } catch (err) {
    console.error('[Seed Error]', err.message);
    process.exitCode = 1;
  } finally {
    await disconnectDB();
  }
}

seedCategories();
