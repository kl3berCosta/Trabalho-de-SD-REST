const cors = require('cors');
app.use(cors());
const express = require('express');
const axios = require('axios');
const path = require('path');
const protobuf = require('protobufjs');

const app = express();
app.use(express.json());

const PORT = 3000;
const favorites = [];
const API_KEY = 'live_9smw0s2CSmPBtoAAM5zSIyuGkrwzsZihNFJjJJy1hQZXxK2fyv9iF05ZmPCRFGYW';

let FavoritesMessage;

protobuf.load(path.join(__dirname, 'favorites.proto'))
  .then(root => {
    FavoritesMessage = root.lookupType('cats.Favorites');
  })
  .catch(err => {
    console.error('Erro ao carregar .proto:', err);
  });

app.get('/cats/breeds', async (req, res) => {
  try {
    const response = await axios.get('https://api.thecatapi.com/v1/breeds', {
      headers: { 'x-api-key': API_KEY }
    });
    const breedList = response.data.map(b => ({ id: b.id, name: b.name }));
    res.json({ breeds: breedList });
  } catch (error) {
    res.status(500).json({ error: 'Erro ao buscar raças de gatos' });
  }
});

app.get('/cats/:breedId', async (req, res) => {
  const { breedId } = req.params;
  try {
    const response = await axios.get(`https://api.thecatapi.com/v1/images/search?breed_ids=${breedId}`, {
      headers: { 'x-api-key': API_KEY }
    });

    if (response.data.length === 0) {
      return res.status(404).json({ error: 'Raça não encontrada' });
    }

    const cat = response.data[0];
    res.json({ breed: breedId, image: cat.url });
  } catch (error) {
    res.status(500).json({ error: 'Erro ao buscar imagem da raça' });
  }
});

app.post('/favorites', (req, res) => {
  const { breedId } = req.body;
  if (!breedId) return res.status(400).json({ error: 'breedId é obrigatório' });

  if (!favorites.includes(breedId)) {
    favorites.push(breedId);
    return res.status(201).json({ message: 'Favorito adicionado', favorites });
  } else {
    return res.status(200).json({ message: 'Raça já favoritada' });
  }
});

app.get('/favorites', (req, res) => {
  res.json({ favorites });
});

app.delete('/favorites/:breedId', (req, res) => {
  const { breedId } = req.params;
  const index = favorites.indexOf(breedId);
  if (index !== -1) {
    favorites.splice(index, 1);
    res.json({ message: 'Favorito removido', favorites });
  } else {
    res.status(404).json({ error: 'Favorito não encontrado' });
  }
});

app.get('/favorites/protobuf', (req, res) => {
  if (!FavoritesMessage) {
    return res.status(500).send('Protobuf não carregado');
  }

  const payload = { breedIds: favorites };
  const errMsg = FavoritesMessage.verify(payload);
  if (errMsg) return res.status(400).send(errMsg);

  const message = FavoritesMessage.create(payload);
  const buffer = FavoritesMessage.encode(message).finish();

  res.setHeader('Content-Type', 'application/x-protobuf');
  res.send(buffer);
});

app.listen(PORT, () => {
  console.log(`Servidor rodando em http://localhost:${PORT}`);
});
