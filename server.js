const express = require('express');
const axios = require('axios'); 
const cors = require('cors');
const mysql = require('mysql2/promise');

const app = express();
const PORT = 3000;

app.use(cors());
app.use(express.json());

let db;

// Função para conectar ao MySQL
async function conectarMySQL() {
    try {
        db = await mysql.createConnection({
            host: 'localhost',
            user: 'root',
            password: 'SUA_SENHA_AQUI', // <--- COLOQUE A SENHA QUE VOCÊ DESCOBRIU AQUI!
            database: 'sistema_enderecos'
        });

        // Cria a tabela caso ela não exista
        await db.query(`
            CREATE TABLE IF NOT EXISTS enderecos (
                id INT AUTO_INCREMENT PRIMARY KEY,
                cep VARCHAR(10),
                logradouro VARCHAR(255),
                numero VARCHAR(20),
                complemento VARCHAR(100),
                bairro VARCHAR(100),
                cidade VARCHAR(100),
                estado VARCHAR(2)
            )
        `);
        console.log("🎲 Conectado ao banco de dados MySQL com sucesso!");
    } catch (error) {
        console.error("❌ Erro de conexão no MySQL:", error.message);
    }
}
conectarMySQL();

// 1. ROTA GET - Buscar direto do MySQL
app.get('/sistema/endereco', async (req, res) => {
    try {
        const [linhas] = await db.query('SELECT * FROM enderecos');
        return res.json(linhas);
    } catch (error) {
        return res.status(500).json({ erro: "Erro ao buscar dados." });
    }
});

// 2. ROTA POST - Buscar no ViaCEP e salvar permanentemente no MySQL
app.post('/sistema/endereco', async (req, res) => {
    const { cep, numero, complemento } = req.body;

    if (!cep) {
        return res.status(400).json({ erro: "O campo CEP é obrigatório!" });
    }

    try {
        const respostaViaCep = await axios.get(`https://viacep.com.br/ws/${cep}/json/`);
        
        if (respostaViaCep.data.erro) {
            return res.status(404).json({ erro: "CEP não encontrado!" });
        }

        const logradouro = respostaViaCep.data.logradouro;
        const bairro = respostaViaCep.data.bairro;
        const cidade = respostaViaCep.data.localidade;
        const estado = respostaViaCep.data.uf;
        const num = numero || "S/N";
        const comp = complemento || "";

        // Grava de verdade no MySQL
        const [resultado] = await db.query(
            `INSERT INTO enderecos (cep, logradouro, numero, complemento, bairro, cidade, estado) 
             VALUES (?, ?, ?, ?, ?, ?, ?)`,
            [respostaViaCep.data.cep, logradouro, num, comp, bairro, cidade, estado]
        );

        const novoEndereco = {
            id: resultado.insertId,
            cep: respostaViaCep.data.cep,
            logradouro,
            numero: num,
            complemento: comp,
            bairro,
            cidade,
            estado
        };

        return res.status(201).json({
            mensagem: "Endereço salvo no MySQL com sucesso!",
            dados: novoEndereco
        });

    } catch (error) {
        return res.status(500).json({ erro: "Erro ao processar." });
    }
});

app.listen(PORT, () => {
    console.log(`🚀 Servidor inteligente ativo na porta ${PORT}!`);
});


