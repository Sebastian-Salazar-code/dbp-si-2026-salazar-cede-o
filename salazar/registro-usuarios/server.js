const express = require('express');
const sqlite3 = require('sqlite3').verbose();
const bcrypt = require('bcryptjs');
const path = require('path');

const app = express();
const PORT = 3000;

// Permite que Express lea cuerpos de petición en formato JSON
app.use(express.json());

// Sirve automáticamente los archivos del Front-end (como index.html) desde /public
app.use(express.static(path.join(__dirname, 'public')));

// Conexión a la base de datos local (se crea usuarios.db si no existe)
const db = new sqlite3.Database('./usuarios.db', (error) => {
  if (error) {
    console.error('Error al conectar con la base de datos:', error.message);
  } else {
    console.log('Conexión exitosa a SQLite');
  }
});

// Crea la tabla usuarios si aún no existe
db.run(`
  CREATE TABLE IF NOT EXISTS usuarios (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    nombre TEXT NOT NULL,
    correo TEXT NOT NULL UNIQUE,
    password TEXT NOT NULL,
    fecha_registro DATETIME DEFAULT CURRENT_TIMESTAMP
  )
`);

// Endpoint de prueba para verificar que la API responde
app.get('/api/mensaje', (req, res) => {
  res.json({
    mensaje: 'API de registro de usuarios funcionando'
  });
});

// Endpoint para registrar un usuario (Create)
app.post('/api/usuarios', async (req, res) => {
  const { nombre, correo, password } = req.body;

  if (!nombre || !correo || !password) {
    return res.status(400).json({
      mensaje: 'Todos los campos son obligatorios'
    });
  }

  try {
    // Cifra la contraseña con un "salt" de 10 rondas
    const passwordCifrado = await bcrypt.hash(password, 10);

    const consulta = `
      INSERT INTO usuarios (nombre, correo, password)
      VALUES (?, ?, ?)
    `;

    db.run(consulta, [nombre, correo, passwordCifrado], function (error) {
      if (error) {
        if (error.message.includes('UNIQUE')) {
          return res.status(409).json({
            mensaje: 'El correo ya está registrado'
          });
        }
        return res.status(500).json({
          mensaje: 'Error al registrar usuario'
        });
      }

      res.status(201).json({
        mensaje: 'Usuario registrado correctamente',
        usuario: {
          id: this.lastID,
          nombre,
          correo
        }
      });
    });
  } catch (error) {
    res.status(500).json({
      mensaje: 'Error interno del servidor'
    });
  }
});

// Endpoint para listar usuarios sin exponer la contraseña (Read)
app.get('/api/usuarios', (req, res) => {
  const consulta = `
    SELECT id, nombre, correo, fecha_registro
    FROM usuarios
  `;

  db.all(consulta, [], (error, filas) => {
    if (error) {
      return res.status(500).json({
        mensaje: 'Error al consultar usuarios'
      });
    }
    res.json(filas);
  });
});

app.listen(PORT, () => {
  console.log(`Servidor ejecutándose en http://localhost:${PORT}`);
});