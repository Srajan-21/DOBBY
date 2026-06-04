import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

import User from './models/User.js';
import Folder from './models/Folder.js';
import Image from './models/Image.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.join(__dirname, '.env') });

// ── Generate a simple PNG image buffer with a solid color ──
// This creates a valid, minimal PNG file entirely in-memory.
function generateColorPNG(width, height, r, g, b) {
  // PNG signature
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

  // IHDR chunk
  const ihdrData = Buffer.alloc(13);
  ihdrData.writeUInt32BE(width, 0);
  ihdrData.writeUInt32BE(height, 4);
  ihdrData[8] = 8;  // bit depth
  ihdrData[9] = 2;  // color type: RGB
  ihdrData[10] = 0; // compression
  ihdrData[11] = 0; // filter
  ihdrData[12] = 0; // interlace
  const ihdr = makeChunk('IHDR', ihdrData);

  // IDAT chunk — raw image data
  // Each row: filter byte (0) + RGB pixels
  const rawRow = Buffer.alloc(1 + width * 3);
  rawRow[0] = 0; // no filter
  for (let x = 0; x < width; x++) {
    rawRow[1 + x * 3] = r;
    rawRow[2 + x * 3] = g;
    rawRow[3 + x * 3] = b;
  }

  // Build uncompressed deflate stream
  // For simplicity, we use zlib-style raw blocks
  const rawData = Buffer.concat(Array(height).fill(rawRow));
  const compressed = deflateRawSimple(rawData);
  const idat = makeChunk('IDAT', compressed);

  // IEND chunk
  const iend = makeChunk('IEND', Buffer.alloc(0));

  return Buffer.concat([signature, ihdr, idat, iend]);
}

function makeChunk(type, data) {
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length, 0);
  const typeBuffer = Buffer.from(type, 'ascii');
  const crcInput = Buffer.concat([typeBuffer, data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(crcInput), 0);
  return Buffer.concat([length, typeBuffer, data, crc]);
}

function crc32(buf) {
  let crc = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    crc ^= buf[i];
    for (let j = 0; j < 8; j++) {
      crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
}

// Simple zlib wrapper (header + raw deflate blocks + adler32)
function deflateRawSimple(data) {
  const MAX_BLOCK = 65535;
  const blocks = [];
  let offset = 0;

  while (offset < data.length) {
    const remaining = data.length - offset;
    const blockSize = Math.min(remaining, MAX_BLOCK);
    const isFinal = offset + blockSize >= data.length;

    const header = Buffer.alloc(5);
    header[0] = isFinal ? 0x01 : 0x00;
    header.writeUInt16LE(blockSize, 1);
    header.writeUInt16LE(blockSize ^ 0xffff, 3);

    blocks.push(header);
    blocks.push(data.subarray(offset, offset + blockSize));
    offset += blockSize;
  }

  // Adler-32 checksum
  let a = 1, b = 0;
  for (let i = 0; i < data.length; i++) {
    a = (a + data[i]) % 65521;
    b = (b + a) % 65521;
  }
  const adler = Buffer.alloc(4); adler.writeUInt32BE(((b << 16) | a) >>> 0, 0);

  // zlib header (CM=8, CINFO=7, FCHECK adjusted for CMF=0x78)
  const zlibHeader = Buffer.from([0x78, 0x01]);

  return Buffer.concat([zlibHeader, ...blocks, adler]);
}

// ── Image definitions: 12 images across categories ──
const IMAGE_DEFS = [
  // Nature folder (4 images)
  { folder: 'Nature', name: 'sunset_ocean.png', r: 255, g: 94, b: 77 },
  { folder: 'Nature', name: 'mountain_peak.png', r: 76, g: 175, b: 80 },
  { folder: 'Nature', name: 'forest_trail.png', r: 46, g: 125, b: 50 },
  { folder: 'Nature', name: 'wildflower_field.png', r: 255, g: 183, b: 77 },

  // Travel folder (4 images, split into 2 subfolders)
  { folder: 'Travel', subfolder: 'Europe', name: 'paris_eiffel.png', r: 63, g: 81, b: 181 },
  { folder: 'Travel', subfolder: 'Europe', name: 'santorini_blue.png', r: 33, g: 150, b: 243 },
  { folder: 'Travel', subfolder: 'Asia', name: 'tokyo_neon.png', r: 233, g: 30, b: 99 },
  { folder: 'Travel', subfolder: 'Asia', name: 'bali_temple.png', r: 255, g: 152, b: 0 },

  // Portraits folder (4 images, split into 2 subfolders)
  { folder: 'Portraits', subfolder: 'Studio', name: 'classic_headshot.png', r: 121, g: 85, b: 72 },
  { folder: 'Portraits', subfolder: 'Studio', name: 'dramatic_light.png', r: 55, g: 55, b: 55 },
  { folder: 'Portraits', subfolder: 'Outdoor', name: 'golden_hour.png', r: 255, g: 213, b: 79 },
  { folder: 'Portraits', subfolder: 'Outdoor', name: 'street_candid.png', r: 158, g: 158, b: 158 },
];

// ── Main seed function ──
async function seed() {
  const mongoUri = process.env.MONGODB_URI || 'mongodb://localhost:27017/dobby';
  console.log('🔗 Connecting to MongoDB...');
  await mongoose.connect(mongoUri);
  console.log('✅ Connected to MongoDB');

  // 1. Upsert the test user
  const email = 'test@dobby.com';
  const password = '123456789';
  const hashedPassword = await bcrypt.hash(password, 10);

  let user = await User.findOne({ email });
  if (user) {
    // Update the password to the requested one
    user.password = hashedPassword;
    user.name = 'Test User';
    await user.save();
    console.log('🔄 Updated existing test user password');
  } else {
    user = await User.create({
      name: 'Test User',
      email,
      password: hashedPassword,
    });
    console.log('🆕 Created test user');
  }

  // 2. Clean up any existing folders/images for this user (fresh seed)
  await Folder.deleteMany({ user: user._id });
  await Image.deleteMany({ user: user._id });
  console.log('🧹 Cleared existing folders & images for test user');

  // 3. Create folder structure
  const folderMap = {}; // "Nature" => ObjectId, "Travel/Europe" => ObjectId

  for (const def of IMAGE_DEFS) {
    const topKey = def.folder;
    // Create top-level folder if not yet created
    if (!folderMap[topKey]) {
      const folder = await Folder.create({
        name: topKey,
        parent: null,
        user: user._id,
      });
      folderMap[topKey] = folder._id;
      console.log(`📁 Created folder: ${topKey}`);
    }

    // Create subfolder if defined
    if (def.subfolder) {
      const subKey = `${topKey}/${def.subfolder}`;
      if (!folderMap[subKey]) {
        const subfolder = await Folder.create({
          name: def.subfolder,
          parent: folderMap[topKey],
          user: user._id,
        });
        folderMap[subKey] = subfolder._id;
        console.log(`  📂 Created subfolder: ${subKey}`);
      }
    }
  }

  // 4. Generate and save images
  const imgWidth = 320;
  const imgHeight = 240;

  for (const def of IMAGE_DEFS) {
    const folderId = def.subfolder
      ? folderMap[`${def.folder}/${def.subfolder}`]
      : folderMap[def.folder];

    const pngBuffer = generateColorPNG(imgWidth, imgHeight, def.r, def.g, def.b);

    await Image.create({
      name: def.name,
      data: pngBuffer,
      contentType: 'image/png',
      size: pngBuffer.length,
      folder: folderId,
      user: user._id,
    });

    const loc = def.subfolder ? `${def.folder}/${def.subfolder}` : def.folder;
    console.log(`  🖼️  Saved image: ${def.name} → ${loc}`);
  }

  console.log('\n════════════════════════════════════════');
  console.log('  ✅ SEED COMPLETE');
  console.log('  Email:    test@dobby.com');
  console.log('  Password: 123456789');
  console.log(`  Folders:  ${Object.keys(folderMap).length}`);
  console.log(`  Images:   ${IMAGE_DEFS.length}`);
  console.log('════════════════════════════════════════\n');

  await mongoose.disconnect();
  process.exit(0);
}

seed().catch((err) => {
  console.error('❌ Seed failed:', err);
  process.exit(1);
});
