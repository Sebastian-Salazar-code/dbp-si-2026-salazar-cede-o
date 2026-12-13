const express = require('express');
const sqlite3 = require('sqlite3').verbose();
const bcrypt = require('bcryptjs');
const path = require('path');

const app = express();
const PORT = 3000;

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

const db = new sqlite3.Database('./usuarios.db', (error) => {
  if (error) {
    console.error('Error al conectar con la base de datos:', error.message);
  } else {
    console.log('Conexión exitosa a SQLite');
  }
});

// 1. Tabla con columna edad
db.run(`
  CREATE TABLE IF NOT EXISTS usuarios (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    nombre TEXT NOT NULL,
    edad INTEGER NOT NULL,
    correo TEXT NOT NULL UNIQUE,
    password TEXT NOT NULL,
    fecha_registro DATETIME DEFAULT CURRENT_TIMESTAMP
  )
`);

app.get('/api/mensaje', (req, res) => {
  res.json({
    mensaje: 'API de registro de usuarios funcionando'
  });
});

// 2. Registrar usuario incluyendo edad
app.post('/api/usuarios', async (req, res) => {
  const { nombre, edad, correo, password } = req.body;
  const edadNumero = Number(edad);

  if (!nombre || edad === undefined || edad === '' || !correo || !password) {
    return res.status(400).json({
      mensaje: 'Todos los campos son obligatorios'
    });
  }

  if (!Number.isInteger(edadNumero) || edadNumero < 1 || edadNumero > 120) {
    return res.status(400).json({
      mensaje: 'La edad debe ser un número entero entre 1 y 120'
    });
  }

  try {
    const passwordCifrado = await bcrypt.hash(password, 10);

    const consulta = `
      INSERT INTO usuarios (nombre, edad, correo, password)
      VALUES (?, ?, ?, ?)
    `;

    db.run(consulta, [nombre.trim(), edadNumero, correo.trim(), passwordCifrado], function (error) {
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
          nombre: nombre.trim(),
          edad: edadNumero,
          correo: correo.trim()
        }
      });
    });
  } catch (error) {
    res.status(500).json({
      mensaje: 'Error interno del servidor'
    });
  }
});

// 3. Listar usuarios incluyendo edad (sin password)
app.get('/api/usuarios', (req, res) => {
  const consulta = `
    SELECT id, nombre, edad, correo, fecha_registro
    FROM usuarios
    ORDER BY id DESC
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

// 4. Eliminar usuario por ID (compatible con el botón Eliminar del frontend)
app.delete('/api/usuarios/:id', (req, res) => {
  const { id } = req.params;

  db.run('DELETE FROM usuarios WHERE id = ?', [id], function (error) {
    if (error) {
      return res.status(500).json({
        mensaje: 'Error al eliminar el usuario'
      });
    }
    if (this.changes === 0) {
      return res.status(404).json({
        mensaje: 'Usuario no encontrado'
      });
    }
    res.json({
      mensaje: 'Usuario eliminado correctamente'
    });
  });
});

app.listen(PORT, () => {
  console.log(`Servidor ejecutándose en http://localhost:${PORT}`);
});