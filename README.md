# Kampüs Oltama Dedektifi

Öğrencilerin şüpheli e-posta, SMS ve WhatsApp mesajlarındaki oltama işaretlerini mesajdan alıntılarla incelemesini sağlayan statik Türkçe araç.

[Tarayıcıda kullan](https://oguzhankaygin.github.io/oltama-dedektifi/)

## Kullanım

1. **Çevrimdışı kural modu.** Mesajı yapıştır ve istersen okulunun alan adını gir. Sonucu incele ve yaşadığın duruma uygun adımı seç.
2. **Claude’da aç.** Maskeli önizlemeyi kontrol et, hazırlanan istemi kopyala ve kendi Claude hesabında yapıştır.
3. **Claude’un yanıtını yapıştır.** Araç JSON yanıtını doğrular ve maskelenmiş mesajla birebir eşleşen alıntılara sahip işaretleri sonuç listesine ekler.

Kontrol listesi kişisel güvenlik adımlarını takip etmeyi sağlar. On kurgusal örneği çevrimiçi alıştırma olarak çözebilir veya çalışma kâğıdını yazdırabilirsin.

Alıştırma bölümünde **Claude ile yeni set üret** seçeneğinden seviye, kanal, konu ve mesaj sayısını belirle. İstemi kendi Claude hesabına yapıştırıp JSON yanıtını araca geri aktar. Seti çözebilir, paylaşmak için JSON olarak indirip yeniden yükleyebilir veya ayrı cevap anahtarıyla yazdırabilirsin. Yüklenen set sekme açıkken bellekte tutulur.

## Gizlilik

Mesaj ve analiz tarayıcıda işlenir. Araç bağlantıları açmaz ve mesajı ağ üzerinden göndermez. Kontrol listesi yalnızca onay verdiğinde tarayıcıda saklanır. Saklanan veriyi **Verilerimi sil** ile kaldırabilirsin. Maskeli istemi Claude’a kendin aktarırsın.

## Yerel çalıştırma

```sh
python3 -m http.server -d docs
```

Tarayıcıda `http://localhost:8000` adresini aç. GitHub Pages kaynak dizini `docs/` olarak ayarlanabilir.

## Testler

Node.js 22 ile `npm test` çalıştır. Sözdizimini her modül için `node --check` ile denetleyebilirsin.

## Sınırlamalar

Kurallar mesajın gerçek kaynağını veya bağlantı hedefinin içeriğini doğrulamaz. Yeni kalıplar gözden kaçabilir, meşru mesajlar da işaret alabilir. Maskeleme bilinen biçimlere dayanır. İstemi paylaşmadan önce ad, öğrenci numarası ve diğer hassas bilgileri önizlemede kontrol et.

## Gerekli bilgiler

- İsteğe bağlı: araç bir üniversitede tanıtılacaksa o üniversitenin bilgi işlem biriminin oltama bildirim adresi (e-posta veya form). Doğrulanmış adres olmadan sayfaya eklenmedi.
- USOM duyurusuna göre ihbar süreçleri www.siberguvenlik.gov.tr adresine taşınıyor; bu adres kontrol sırasında (2026-12-01) sunucudan açılamadığı için yalnızca USOM bildirim sayfasına bağlantı verildi. Yeni adres doğrulanınca güncellenmeli.
