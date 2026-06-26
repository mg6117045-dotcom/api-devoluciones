const express = require('express');
const pool = require('./db');
const app = express();

// Para que Express entienda JSON
app.use(express.json());

// Para permitir peticiones desde Angular
app.use((req, res, next) => {
  res.header('Access-Control-Allow-Origin', '*');
  res.header('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE');
  res.header('Access-Control-Allow-Headers', 'Content-Type');
  next();
});

// Hola mundo
app.get('/hola-mundo', (req, res) => {
  res.send('Hello World! - API Devoluciones')
});

/*
CREATE TABLE devoluciones (
  id SERIAL PRIMARY KEY,
  prestamo_id INT NOT NULL,
  fecha_devolucion DATE NOT NULL DEFAULT CURRENT_DATE,
  estado_libro VARCHAR(50) DEFAULT 'bueno',
  observaciones VARCHAR(255)
);
*/

// --- RUTAS ---

// 1. OBTENER TODAS LAS DEVOLUCIONES
app.get('/devoluciones', async (req, res) => {
  try {
    const resultado = await pool.query('SELECT * FROM devoluciones');
    res.json(resultado.rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 2. OBTENER UNA DEVOLUCIÓN POR ID
app.get('/devoluciones/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const resultado = await pool.query('SELECT * FROM devoluciones WHERE id = $1', [id]);
    if (resultado.rows.length === 0)
      return res.status(404).json({ error: 'Devolución no encontrada' });
    res.json(resultado.rows[0]);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 3. CREAR UNA DEVOLUCIÓN
// Nota: "fecha_devolucion" y "estado_libro" usarán sus valores DEFAULT en la BD si no se envían.
app.post('/devoluciones', async (req, res) => {
  try {
    const { prestamo_id, fecha_devolucion, estado_libro, observaciones } = req.body;

    // Construimos la query de inserción de forma dinámica según los datos que vengan en el body
    const campos = ['prestamo_id'];
    const valores = [prestamo_id];

    if (fecha_devolucion) { campos.push('fecha_devolucion'); valores.push(fecha_devolucion); }
    if (estado_libro) { campos.push('estado_libro'); valores.push(estado_libro); }
    if (observaciones) { campos.push('observaciones'); valores.push(observaciones); }

    const columnasQuery = campos.join(', ');
    const indicesQuery = campos.map((_, index) => `$${index + 1}`).join(', ');

    const query = `INSERT INTO devoluciones (${columnasQuery}) VALUES (${indicesQuery}) RETURNING *`;
    
    const nuevaDevolucion = await pool.query(query, valores);
    res.status(201).json(nuevaDevolucion.rows[0]);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 4. ELIMINAR UNA DEVOLUCIÓN
app.delete('/devoluciones/:id', async (req, res) => {
  try {
    const { id } = req.params;
    await pool.query('DELETE FROM devoluciones WHERE id = $1', [id]);
    res.json({ mensaje: 'Devolución eliminada correctamente' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 5. ACTUALIZAR UNA DEVOLUCIÓN DE MANERA TOTAL (PUT)
app.put('/devoluciones/:id', async (req, res) => {
  const { id } = req.params;
  const { prestamo_id, fecha_devolucion, estado_libro, observaciones } = req.body;
  try {
    const query = `
      UPDATE devoluciones 
      SET prestamo_id = $1, fecha_devolucion = $2, estado_libro = $3, observaciones = $4 
      WHERE id = $5 RETURNING *`;
    
    const resultado = await pool.query(query, [prestamo_id, fecha_devolucion, estado_libro, observaciones, id]);
    if (resultado.rows.length === 0) {
      return res.status(404).json({ error: 'Devolución no encontrada' });
    }
    res.json({ mensaje: 'Actualizado con éxito', devolucion: resultado.rows[0] });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 6. ACTUALIZAR UNA DEVOLUCIÓN DE MANERA PARCIAL (PATCH)
app.patch('/devoluciones/:id', async (req, res) => {
  const { id } = req.params;
  const campos = req.body;
  if (Object.keys(campos).length === 0) {
    return res.status(400).json({ error: 'No se enviaron campos para actualizar' });
  }
  try {
    const llaves = Object.keys(campos);
    const valores = Object.values(campos);
    const setQuery = llaves
      .map((llave, index) => `${llave} = $${index + 1}`)
      .join(', ');
    const query = `UPDATE devoluciones SET ${setQuery} WHERE id = $${llaves.length + 1} RETURNING *`;
    const resultado = await pool.query(query, [...valores, id]);
    if (resultado.rows.length === 0) {
      return res.status(404).json({ error: 'Devolución no encontrada' });
    }
    res.json({
      mensaje: 'Campo(s) actualizado(s) con éxito',
      devolucion: resultado.rows[0]
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

const PORT = process.env.PORT || 3004;
app.listen(PORT, () => {
  console.log(`API Devoluciones corriendo en http://localhost:${PORT}`);
});
