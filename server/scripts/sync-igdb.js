import "dotenv/config";
import { PrismaClient } from "@prisma/client";
import ajustes from "./ajustes.js";

const { IGDB_CLIENT_ID: id, IGDB_CLIENT_SECRET: secret } = process.env;
if (!id || !secret) {
  console.error("Faltam IGDB_CLIENT_ID ou IGDB_CLIENT_SECRET no server/.env");
  process.exit(1);
}

const TOTAL = 3000;        // quantos jogos importar, dos mais avaliados
const FAMOSOS = 450;      // posições 1 a 150
const CONHECIDOS = 700;   // posições 151 a 450; o resto é obscuro

const prisma = new PrismaClient();
const normalizar = (t) =>
  t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]/g, "");

async function pedir(url, opcoes) {
  const res = await fetch(url, opcoes);
  if (!res.ok) throw new Error(`${res.status} ${await res.text()}`);
  return res.json();
}

async function buscarJogos(token) {
  const jogos = [];
  for (let offset = 0; offset < TOTAL; offset += 500) {
    const lote = await pedir("https://api.igdb.com/v4/games", {
      method: "POST",
      headers: { "Client-ID": id, Authorization: `Bearer ${token}` },
      body: `fields name, cover.image_id, first_release_date, total_rating_count,
        alternative_names.name, platforms.name, genres.name;
        where game_type = (0,8,9) & version_parent = null & cover != null & total_rating_count > 0;
        sort total_rating_count desc;
        limit ${Math.min(500, TOTAL - offset)}; offset ${offset};`
    });
    jogos.push(...lote);
  }
  return jogos;
}

async function main() {
  const { access_token } = await pedir("https://id.twitch.tv/oauth2/token", {
    method: "POST",
    body: new URLSearchParams({ client_id: id, client_secret: secret, grant_type: "client_credentials" })
  });
  const jogos = await buscarJogos(access_token);
  console.log(`${jogos.length} jogos encontrados. Gravando...`);

  for (const [posicao, g] of jogos.entries()) {
    const ano = g.first_release_date
      ? new Date(g.first_release_date * 1000).getUTCFullYear()
      : null;

    const existente =
      (await prisma.game.findUnique({ where: { externalId: g.id } })) ??
      (await prisma.game.findFirst({
        where: { externalId: null, normalizedTitle: g.name.toLowerCase(), releaseYear: ano }
      }));

    // Remakes repetem o nome do original: o ano diferencia
    let titulo = g.name.trim();
    const repetido = await prisma.game.findUnique({
      where: { normalizedTitle: titulo.toLowerCase() }
    });
    if (repetido && repetido.id !== existente?.id) titulo = `${titulo} (${ano ?? g.id})`;

    const apelidos = (g.alternative_names ?? [])
      .map((a) => a.name)
      .filter((nome) => !nome.includes(",") && normalizar(nome).length >= 2);

    const nivel =
      ajustes[g.name] ??
      (posicao < FAMOSOS ? "facil" : posicao < CONHECIDOS ? "normal" : "dificil");

    const data = {
      externalId: g.id,
      ratingCount: g.total_rating_count,
      title: titulo,
      normalizedTitle: titulo.toLowerCase(),
      aliases: apelidos.join(","),
      coverUrl: `https://images.igdb.com/igdb/image/upload/t_cover_big/${g.cover.image_id}.jpg`,
      releaseYear: ano,
      platforms: (g.platforms ?? []).map((p) => p.name).join(", "),
      genres: (g.genres ?? []).map((x) => x.name).join(", "),
      difficulty: nivel,
      isActive: true,
      isDailyEligible: nivel === "facil"
    };

    if (existente) await prisma.game.update({ where: { id: existente.id }, data });
    else await prisma.game.create({ data });
  }

  for (const nivel of ["facil", "normal", "dificil"]) {
    console.log(nivel, await prisma.game.count({ where: { difficulty: nivel } }));
  }
}

main()
  .catch((e) => { console.error(e.message); process.exitCode = 1; })
  .finally(() => prisma.$disconnect());
