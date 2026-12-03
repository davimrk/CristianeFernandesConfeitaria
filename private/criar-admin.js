require("dotenv").config();

const { Pool } = require("pg");
const bcrypt = require("bcryptjs");

async function main() {
  const databaseUrl = process.env.DATABASE_URL || process.env.DB_URL;
  const nome = process.env.ADMIN_NAME || "Administrador";
  const email = process.env.ADMIN_EMAIL?.trim();
  const senha = process.env.ADMIN_PASSWORD;

  if (!databaseUrl || !email || !senha) {
    throw new Error("Configure DATABASE_URL, ADMIN_EMAIL e ADMIN_PASSWORD no .env.");
  }

  const db = new Pool({
    connectionString: databaseUrl,
    ssl: { rejectUnauthorized: false },
    connectionTimeoutMillis: 10000
  });

  try {
    const hash = await bcrypt.hash(senha, 12);
    await db.query(
      "INSERT INTO admins (nome, email, senha_hash) VALUES ($1, lower($2), $3) ON CONFLICT (email) DO NOTHING",
      [nome, email, hash]
    );
    console.log("Administrador criado ou já existente.");
  } finally {
    await db.end();
  }
}

main().catch((erro) => {
  console.error("Erro ao criar administrador:", erro.message);
  process.exitCode = 1;
});
