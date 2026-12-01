const express = require('express');
const path = require('path');
<<<<<<< HEAD
=======

>>>>>>> 8c01b77641d572246906210d8170a05c8ce36ab1
const app = express();
const PORT = Number(process.env.PORT) || 3000;

app.use(express.json());

<<<<<<< HEAD
=======
app.get('/api/status', (req, res) => {
  res.json({ online: true, mensagem: 'Servidor da confeitaria funcionando!' });
});


>>>>>>> 8c01b77641d572246906210d8170a05c8ce36ab1
const produtos = [
  { id: 1, nome: 'Bolos decorados', categoria: 'Bolos' },
  { id: 2, nome: 'Cupcakes', categoria: 'Doces' },
  { id: 3, nome: 'Brownies', categoria: 'Doces' },
  { id: 4, nome: 'Donuts', categoria: 'Doces' },
  { id: 5, nome: 'Tortas artesanais', categoria: 'Tortas' },
  { id: 6, nome: 'Sobremesas especiais', categoria: 'Sobremesas' }
];

<<<<<<< HEAD
app.get('/api/status', (req, res) => {
  res.json({
    online: true,
    mensagem: 'Servidor da confeitaria funcionando!'
  });
});

=======
>>>>>>> 8c01b77641d572246906210d8170a05c8ce36ab1
app.get('/api/produtos', (req, res) => {
  res.json(produtos);
});

<<<<<<< HEAD
app.use(express.static(path.join(__dirname, 'public')));
app.use('/imagens', express.static(path.join(__dirname, 'imagens')));
app.use('/carrossel', express.static(path.join(__dirname, 'carrossel')));
=======
app.use(express.static(path.join(__dirname)));
>>>>>>> 8c01b77641d572246906210d8170a05c8ce36ab1

app.listen(PORT, () => {
  console.log(`Confeitaria aberta em http://localhost:${PORT}`);
});
