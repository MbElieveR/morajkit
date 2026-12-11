# FLUX

**Flexible · Layered · Utility · Experience** (eski adı Moraj)

After Effects ve Premiere Pro için efekt paneli: yazı animasyonları, kamera hareketleri, geçişler, 3D konum ve çizgi animasyonları, arka planlar, stiller ve ses efektleri.

## İlk kurulum (her bilgisayarda bir kez)

1. After Effects ve Premiere Pro'yu kapat.
2. Sana verilen kurulum zip'ini aç:
   - **Windows:** `FLUX Kurulum.exe` > İleri > Bitir.
     SmartScreen uyarısı çıkarsa: "Ek bilgi" > "Yine de çalıştır".
   - **Mac:** `FLUX Kurulum.pkg` > Devam > Yükle > Mac şifren.
     macOS uyarı verirse: Sistem Ayarları > Gizlilik ve Güvenlik > "Yine de Aç".
3. After Effects / Premiere Pro: **Window > Extensions > FLUX**

Kaldırmak için zip'teki `FLUX Kaldir.exe` / `FLUX Kaldir.pkg` dosyasını kullan. Eski Moraj kurulumları FLUX kurulumuyla kendiliğinden değiştirilir.

## Güncellemeler

Yeni bir sürüm yayınlandığında panelin sol altında **"Güncelle · vX.Y"** düğmesi çıkar. Düğmeye basınca panel yeni sürümü bu depodan indirir, kendi dosyalarını değiştirir ve yeniden yüklenir. Anahtar, silme ya da yeniden kurulum gerekmez.

Panel açılışta ve açık kaldığı sürece 6 saatte bir kendisi bakar. Ayarlar'daki **Şimdi denetle** düğmesiyle hemen de bakılabilir.

Panel, `panel/js/config.js` içindeki `updateRepos` listesindeki depo adlarını sırayla dener (önce `MbElieveR/flux`, sonra `MbElieveR/morajkit`). Bu sayede depo yeniden adlandırılsa da güncellemeler kopmaz.

## Depo düzeni

| Yol | İçerik |
| --- | --- |
| `panel/` | Panelin kendisi. Adobe kimliği `com.moraj.panel` olarak kalır; güncellemelerin kopmaması için değiştirilmez. Güncellemeler buradan indirilir. |
| `latest.json` | Son sürüm bilgisi. Paneller buna bakar. |
| `installer/` | Kurulum programlarının kaynağı (Windows: NSIS, Mac: `build_pkg.py`). |

Lisanslı dosyalar bu depoda yoktur ve olmamalıdır:

- ses dosyaları: `panel/sfx/lic_*.wav`
- Menda fontu: `panel/fonts/lic_menda-*.woff2`

Bunlar yalnızca elden dağıtılan kurulum programlarıyla gelir; güncelleyici onları silmez. Font yoksa başlıklar Hakimi ile görünür. Kurulum programlarını bu depodan üretirken bu dosyaları yerelde `panel/` içine ekle; `.gitignore` onları depoya göndermez.

## Yeni sürüm yayınlama

1. `panel/js/config.js` ve `panel/CSXS/manifest.xml` içindeki sürümü artır (ör. `4.0.0` > `4.1.0`).
2. Panel değişikliklerini commit'le ve gönder.
3. `latest.json` dosyasında `version` ve `notes` alanlarını güncelle. `ref` alanına 2. adımdaki commit'in tam SHA'sını yaz. Bu dosyayı ayrı bir commit olarak gönder.

Sıra önemli: `latest.json` en son güncellenir, böylece paneller her zaman tamamlanmış bir sürümü indirir. Kurulum programları yalnızca ilk kurulum içindir; sonraki sürümlerde yeniden üretmek gerekmez.
