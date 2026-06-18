// ============================================================
// Avaliacao Final - API REST de Catalogo de Filmes e Series
// ============================================================
//
// Implementa este servidor do zero usando:
//
// - express
// - dotenv
// - mysql2/promise
//
// A base de dados, a tabela e os dados iniciais devem ser criados
// no MySQL Workbench com o ficheiro database.sql.
//
// Rotas obrigatorias:
//
// GET    /api/estado
// GET    /api/filmes
// GET    /api/filmes/:id
// POST   /api/filmes
// PUT    /api/filmes/:id
// PATCH  /api/filmes/:id/visto
// DELETE /api/filmes/:id
//
// Testa tudo no Postman, Thunder Client ou Bruno.



require("dotenv").config()

const express = require("express"); 
const app = express(); 
const mySQL = require("mysql2/promise");
const PORT = 3000; 



const pool = mySQL.createPool({
  host: process.env.DATABASE_HOST,
  port: Number(process.env.DATABASE_PORT || 3306),
  user: process.env.DATABASE_USER,
  password: process.env.DATABASE_PASSWORD,
  database: process.env.DATABASE_NAME,
  waitForConnections: true,
  connectionLimit: 5,
  queueLimit: 0,
})

app.use(express.json())

const generosValidos = [
  "acao", "comedia", "drama", "terror",
  "ficcao", "documentario", "animacao", "outro"
];

function validarFilme(req, res, next) {
  const anoAtual = new Date().getFullYear();
  const { titulo, realizador, genero, ano, tipo, avaliacao } = req.body;

  if (!titulo || titulo.length < 2) {
    return res.status(400).json({ erro: "O título deve ter pelo menos 2 caracteres" });
  }

  if (!realizador || realizador.trim() === "") {
    return res.status(400).json({ erro: "O realizador é obrigatório" });
  }

  if (!genero || !generosValidos.includes(genero)) {
    return res.status(400).json({ erro: "Género inválido" });
  }

  if (!ano || ano < 1900 || ano > anoAtual) {
    return res.status(400).json({ erro: "Ano inválido" });
  }

  if (!tipo || !["filme", "serie"].includes(tipo)) {
    return res.status(400).json({ erro: "Tipo deve ser 'filme' ou 'serie'" });
  }

  if (avaliacao !== undefined && avaliacao !== null) {
    if (avaliacao < 1 || avaliacao > 5) {
      return res.status(400).json({ erro: "Avaliação deve estar entre 1 e 5" });
    }
  }

  next();
}

function validarId(req, res, next) {
  const id = Number(req.params.id);
  if (isNaN(id)) {
    return res.status(400).json({ erro: "ID inválido" });
  }
  next();
}

async function verificarFilmeExiste(req, res, next) {
  try {
    const [rows] = await pool.query("SELECT * FROM filmes WHERE id = ?", [req.params.id]);

    if (rows.length === 0) {
      return res.status(404).json({ erro: "Filme não encontrado" });
    }

    req.filme = rows[0];
    next();
  } catch (error) {
    res.status(500).json({ erro: "Erro ao verificar filme" });
  }
}




app.get (("/"), (req, res) => {
    res.json({mensagem: "Bem vindo ao Catálogo de Filmes"})
})


app.get("/api/estado", (req, res) => {
  res.json({ status: "Servidor a rodar", hora: new Date() });
});


app.get("/api/filmes", async (req, res) => {
  try {
    const [rows] = await pool.query("SELECT * FROM filmes");
    res.json(rows);
  } catch (error) {
    res.status(500).json({ erro: "Erro ao buscar filmes" });
  }
});


app.get("/api/filmes/:id", validarId, verificarFilmeExiste, (req, res) => {
  res.json(req.filme);
});


app.post("/api/filmes", validarFilme, async (req, res) => {
  const { titulo, realizador, genero, ano, tipo, avaliacao, visto } = req.body;

  try {
    //já existe?
    const [existe] = await pool.query(
      "SELECT * FROM filmes WHERE titulo = ? AND realizador = ? AND ano = ?",
      [titulo, realizador, ano]
    );

    if (existe.length > 0) {
      return res.status(400).json({ erro: "O filme já existe" });
    }

    //post
    const sql = `
      INSERT INTO filmes (titulo, realizador, genero, ano, tipo, avaliacao, visto) VALUES (?, ?, ?, ?, ?, ?, ?)`;

    const [result] = await pool.query(sql, [
      titulo, realizador, genero, ano, tipo, avaliacao, visto
    ]);

  
    const [novo] = await pool.query("SELECT * FROM filmes WHERE id = ?", [result.insertId]);
    res.status(201).json(novo[0]);

  } catch (error) {
    console.error(error);
    res.status(500).json({ erro: "Erro ao criar filme" });
  }
});


app.put("/api/filmes/:id", validarId, verificarFilmeExiste, validarFilme, async (req, res) => {
  const { titulo, realizador, genero, ano, tipo, avaliacao, visto } = req.body;

  try {
    //duplicados
    const [duplicado] = await pool.query(
      `SELECT * FROM filmes 
       WHERE titulo = ? AND realizador = ? AND ano = ? AND id <> ?`,
      [titulo, realizador, ano, req.params.id]
    );

    if (duplicado.length > 0) {
      return res.status(400).json({ erro: "Já existe outro filme com estes dados" });
    }

    //put
    const sql = `
      UPDATE filmes
      SET titulo=?, realizador=?, genero=?, ano=?, tipo=?, avaliacao=?, visto=?
      WHERE id=?
    `;

    await pool.query(sql, [
      titulo, realizador, genero, ano, tipo, avaliacao, visto, req.params.id
    ]);

   
    const [atualizado] = await pool.query("SELECT * FROM filmes WHERE id = ?", [
      req.params.id
    ]);

    res.json(atualizado[0]);

  } catch (error) {
    console.error(error);
    res.status(500).json({ erro: "Erro para atualizar filme" });
  }
});


app.patch("/api/filmes/:id/visto", validarId, verificarFilmeExiste, async (req, res) => {
  try {
  
    const novoValor = !req.filme.visto;
  
    await pool.query(
      "UPDATE filmes SET visto = ? WHERE id = ?",
      [novoValor, req.params.id]
    );

      const [atualizado] = await pool.query(
      "SELECT * FROM filmes WHERE id = ?",
      [req.params.id]
    );

    res.status(200).json(atualizado[0]);

  } catch (error) {
    console.error(error);
    res.status(500).json({ erro: "Erro ao alternar o campo 'visto'" });
  }
});


app.delete("/api/filmes/:id", validarId, verificarFilmeExiste, async (req, res) => {
  try {
    await pool.query("DELETE FROM filmes WHERE id = ?", [req.params.id]);
    res.status(204).send();
  } catch {
    res.status(500).json({ erro: "Erro ao apagar filme" });
  }
});





app.listen(PORT, async ()=>{
    console.log(`servidor a rolar na porta ${PORT}`)
 
    try {
        await pool.execute("SELECT 1")
        console.log("Ligado a base de dados mySQL:")
    } catch(erro) {
        console.log("Erro na ligação ao servidor SQL:", erro.message)
    }
    
})