import mongoose from 'mongoose';
import dotenv from 'dotenv';
import dns from 'node:dns';
import Service from './models/Service.js';
import { INITIAL_SERVICES } from './src/data/adminData.js';

dotenv.config();
dns.setServers(['8.8.8.8', '1.1.1.1']);

const syncServices = async () => {
  try {
    await mongoose.connect(process.env.MONGODB_URI);
    console.log('Connected to MongoDB...');

    await Service.deleteMany({});
    const docs = INITIAL_SERVICES.map((service) => {
      const document = { ...service };
      delete document.id;
      return document;
    });
    const inserted = await Service.insertMany(docs);

    console.log(`Synced ${inserted.length} services to MongoDB!`);
    process.exit(0);
  } catch (err) {
    console.error('Sync failed:', err.message);
    process.exit(1);
  }
};

syncServices();
