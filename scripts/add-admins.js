const fs = require('node:fs');
const path = require('node:path');
const bcrypt = require('bcryptjs');
const dotenv = require('dotenv');

const rootDir = path.resolve(__dirname, '..');
const envLocalPath = path.join(rootDir, '.env.local');
const envPath = path.join(rootDir, '.env');

if (fs.existsSync(envLocalPath)) {
  dotenv.config({ path: envLocalPath });
}
if (fs.existsSync(envPath)) {
  dotenv.config({ path: envPath });
}

function printUsage() {
  console.log(`
Penggunaan:
  npm run admin:add
  npm run admin:add -- --file admins.local.json
  npm run admin:add -- --admin "admin1:Pass1234!:Admin Satu" --admin "admin2:Pass5678!:Admin Dua"

Opsi:
  --file <path>       Baca daftar admin dari file JSON (default: admins.local.json)
  --admin <spec>      Tambah admin via CLI dengan format "username:password:nama" (bisa diulang)
  --update-existing   Perbarui password_hash & nama jika username sudah terdaftar
  -h, --help          Tampilkan bantuan ini
`.trim());
}

function parseArgs(argv) {
  const options = {
    file: null,
    admins: [],
    updateExisting: false,
    help: false,
  };

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '-h' || arg === '--help') {
      options.help = true;
    } else if (arg === '--update-existing') {
      options.updateExisting = true;
    } else if (arg === '--file') {
      const next = argv[i + 1];
      if (!next) throw new Error('Opsi --file membutuhkan path file JSON.');
      options.file = next;
      i += 1;
    } else if (arg === '--admin') {
      const next = argv[i + 1];
      if (!next) throw new Error('Opsi --admin membutuhkan format "username:password:nama".');
      options.admins.push(parseAdminCliSpec(next));
      i += 1;
    } else {
      throw new Error(`Argumen tidak dikenal: ${arg}`);
    }
  }

  return options;
}

function parseAdminCliSpec(spec) {
  const firstColon = spec.indexOf(':');
  const secondColon = firstColon === -1 ? -1 : spec.indexOf(':', firstColon + 1);
  if (firstColon <= 0 || secondColon <= firstColon + 1 || secondColon >= spec.length - 1) {
    throw new Error(
      `Format --admin tidak valid: "${spec}". Gunakan format "username:password:nama".`
    );
  }
  return {
    username: spec.slice(0, firstColon),
    password: spec.slice(firstColon + 1, secondColon),
    nama: spec.slice(secondColon + 1),
  };
}

function loadAdminsFromFile(filePath) {
  const resolved = path.isAbsolute(filePath) ? filePath : path.join(rootDir, filePath);
  if (!fs.existsSync(resolved)) {
    throw new Error(`File daftar admin tidak ditemukan: ${resolved}`);
  }

  const parsed = JSON.parse(fs.readFileSync(resolved, 'utf8'));
  if (!Array.isArray(parsed)) {
    throw new Error('Isi file JSON admin harus berupa array objek.');
  }
  return parsed;
}

function validateAdminEntry(entry, index) {
  const username = String(entry?.username ?? '').trim();
  const password = String(entry?.password ?? '');
  const nama = String(entry?.nama ?? '').trim();

  if (!username || username.length > 50) {
    throw new Error(`Baris #${index + 1}: username wajib diisi (maks. 50 karakter).`);
  }
  if (password.length < 6) {
    throw new Error(`Baris #${index + 1} (${username}): password minimal 6 karakter.`);
  }
  if (!nama || nama.length > 100) {
    throw new Error(`Baris #${index + 1} (${username}): nama wajib diisi (maks. 100 karakter).`);
  }

  return { username, password, nama };
}

async function run() {
  const options = parseArgs(process.argv.slice(2));
  if (options.help) {
    printUsage();
    return;
  }

  const rawEntries = [];
  if (options.file) {
    rawEntries.push(...loadAdminsFromFile(options.file));
  }
  if (options.admins.length > 0) {
    rawEntries.push(...options.admins);
  }
  if (!options.file && options.admins.length === 0) {
    rawEntries.push(...loadAdminsFromFile('admins.local.json'));
  }

  if (rawEntries.length === 0) {
    throw new Error('Tidak ada data admin yang diberikan.');
  }

  const admins = rawEntries.map(validateAdminEntry);
  const pool = require('../backend/config/database');

  let inserted = 0;
  let updated = 0;
  let skipped = 0;

  try {
    await pool.testConnection();

    for (const admin of admins) {
      const passwordHash = await bcrypt.hash(admin.password, 10);

      if (options.updateExisting) {
        const [result] = await pool.query(
          `INSERT INTO admin (username, password_hash, nama)
           VALUES (?, ?, ?)
           ON DUPLICATE KEY UPDATE
             password_hash = VALUES(password_hash),
             nama = VALUES(nama)`,
          [admin.username, passwordHash, admin.nama]
        );
        if (result.affectedRows === 1) {
          inserted += 1;
          console.log(`[ADDED]   ${admin.username} (${admin.nama})`);
        } else {
          updated += 1;
          console.log(`[UPDATED] ${admin.username} (${admin.nama})`);
        }
      } else {
        const [result] = await pool.query(
          `INSERT IGNORE INTO admin (username, password_hash, nama)
           VALUES (?, ?, ?)`,
          [admin.username, passwordHash, admin.nama]
        );
        if (result.affectedRows > 0) {
          inserted += 1;
          console.log(`[ADDED]   ${admin.username} (${admin.nama})`);
        } else {
          skipped += 1;
          console.log(`[SKIPPED] ${admin.username} sudah terdaftar`);
        }
      }
    }

    console.log(
      `\nSelesai: ${inserted} ditambahkan, ${updated} diperbarui, ${skipped} dilewati.`
    );
  } finally {
    await pool.end();
  }
}

run().catch((err) => {
  console.error(`Error: ${err.message}`);
  process.exit(1);
});
