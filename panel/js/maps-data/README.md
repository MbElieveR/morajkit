# FLUX Maps — gömülü harita verisi

Bu klasördeki dosyalar `tools/maps-build.js` ile üretilir; elle değiştirmeyin.

| Dosya | İçerik | Kaynak katman |
|---|---|---|
| `countries.js` | 242 ülke/bölge sınırı (50m sadeleştirilmiş + 110m düşük ayrıntı), adlar (EN/TR) | `ne_50m_admin_0_countries`, `ne_110m_admin_0_countries` |
| `land.js` | Kara kütleleri (küre için kaba anahat) | `ne_110m_land` |
| `places.js` | 7.342 yerleşim (ad, TR/EN ad, ülke, nüfus, enlem/boylam, başkent) | `ne_10m_populated_places` |

## Lisans / kaynak

Made with **Natural Earth** — free vector and raster map data @ naturalearthdata.com.
Natural Earth verisi **kamu malıdır (public domain)**; lisans ücreti, atıf zorunluluğu veya API anahtarı yoktur
(bkz. https://www.naturalearthdata.com/about/terms-of-use/). Veri, github.com/nvkelso/natural-earth-vector
deposundan alınmış, Douglas-Peucker ile sadeleştirilmiş ve 0,01° hassasiyetle kodlanmıştır.

Sınırlar Natural Earth'ün "de facto" gösterimini izler; tartışmalı bölgeler için kullanıcı kendi kontrolünü yapmalıdır.

Yeniden üretmek:

```
node tools/maps-build.js <natural-earth geojson klasörü>
node tools/maps-sync.js        # js/maps-lib.js -> jsx/maps.jsx gömülü kopya
```

Harita sekmesi hiçbir harici harita servisine bağlanmaz; tüm veri bu dosyalardadır.
