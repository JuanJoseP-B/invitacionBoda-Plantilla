const assert = require('node:assert/strict');
const { compararNombres } = require('./publicacion-cloudflare/coincidencias.js');
assert.equal(compararNombres('María Pérez', 'maria perez'), 'mismo nombre');
assert.equal(compararNombres('Jose Martinez', 'José Martines'), 'nombre similar');
assert.equal(compararNombres('Ana Pérez', 'Ana López'), null);
assert.equal(compararNombres('María', 'Mario'), null);
assert.equal(compararNombres('', ''), null);
console.log('Pruebas de coincidencias: correctas.');
