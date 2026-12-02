const bcrypt = require("bcryptjs");
const { Pool } = require("pg");

async function criarAdmin() {
  const { ADMIN_NAME, ADMIN_EMAIL, ADMIN_PASSWORD, DATABASE_URL, DATABASE_SSL } = process.env;

  if (!DATABASE_URL || !ADMIN_EMAIL || !ADMIN_PASSWORD) {
    throw new Error("Configure DATABASE_URL, ADMIN_EMAIL e ADMIN_PASSWORD antes de criar o administrador.");
  }

  const pool = new Pool({
    connectionString: DATABASE_URL,
    ssl: DATABASE_SSL === "true" ? { rejectUnauthorized: false } : undefined
  });

  try {
    const hash = await bcrypt.hash(ADMIN_PASSWORD, 12);
    await pool.query(
      `INSERT INTO admins (nome, email, senha_hash)
       VALUES ($1, lower($2), $3)
       ON CONFLICT (email) DO NOTHING`,
      [ADMIN_NAME || "Administrador", ADMIN_EMAIL.trim(), hash]
    );
    console.log("Administrador criado ou já existente.");
  } finally {
    await pool.end();
  }
}

criarAdmin().catch((erro) => {
  console.error(erro.message);
  process.exitCode = 1;
});
