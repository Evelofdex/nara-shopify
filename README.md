# Cara jalanin

## 1. Benerin .env dulu
secara default file `.env` gk akan ada di project repo, darisana bikin manual dulu, kasih nama `.env`

- Isi apaan nanti?
Nah itu kan ada file `.env-example`, itu copy isi teks didalem file itu, trus paste kedalem file `.env` yg baru tadi dibuat

- isi `.env` nanti bakalan kyk gini:
```env
PORT=3000
SHOPIFY_STORE_DOMAIN=
SHOPIFY_STOREFRONT_ACCESS_TOKEN=
SHOPIFY_API_VERSION=
```
itu port biarin aj 3000, nah buat store domain sama access token, tak info discord(yakali ku share sini)

nah buat version harusnya bebas sih, klo bisa angka sama titik aj, jadi kek `0.0.1` misal

- contoh misal file `.env`
```env
PORT=3000
SHOPIFY_STORE_DOMAIN=nama-toko-mu.myshopify.com
SHOPIFY_STOREFRONT_ACCESS_TOKEN=exxxxxxxxxxxxxxx2
SHOPIFY_API_VERSION=2025-01
```

## 2. Setelah ngatur .env

- run ini:
```bash
npm run dev
```

- atau ini klo misal gk work:
```bash
npm start
```

