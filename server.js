const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '.env') });
const express = require('express');

const homeRouter = require('./routes/home');
const koleksiRouter = require('./routes/koleksi');
const produkRouter = require('./routes/produk');
const cartRouter = require('./routes/cart');

const app = express();
const PORT = process.env.PORT || 3000;

app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, 'public')));

app.use('/', homeRouter);
app.use('/koleksi', koleksiRouter);
app.use('/produk', produkRouter);
app.use('/cart', cartRouter);

app.use((req, res) => {
  res.status(404).render('pages/home', {
    title: 'Halaman Tidak Ditemukan | Nara',
    collections: [],
    error: 'Halaman tidak ditemukan.',
  });
});

if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`Nara server berjalan di http://localhost:${PORT}`);
  });
}

module.exports = app;
