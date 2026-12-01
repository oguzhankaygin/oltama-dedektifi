export const school = 'ornek.edu.tr';
export const demo = `Kimden: "Ornek Üniversitesi Bilgi İşlem" <destek@giris.example>
Reply-To: talep@yanit.invalid
Konu: Hesap erişimi hakkında

Sayın kullanıcı,
24 saat içinde okul e-postanın şifresini bu sayfaya gir.
https://ornek-edu-tr.giris.example/hesap
Aksi halde hesabınız askıya alınacak.`;

export const exercises = [
  [true, demo, 'Görünen gönderen okulun adını kullanıyor. Adres okulun alan adında yer almıyor ve mesaj şifre istiyor.'],
  [false, 'Kimden: Öğrenci işleri <duyuru@ornek.edu.tr>\nDers kayıt takvimi https://obs.ornek.edu.tr/takvim adresinde yayımlandı.', 'Duyuru bir takvime yönlendiriyor. Bağlantı kurgusal okulun alt alan adında.'],
  [true, 'Burs kazandınız! Ödülünü almak için hemen Telegram üzerinden Burs birimine ulaş.', 'Para vaadine zaman baskısı ve kanal değiştirme eşlik ediyor.'],
  [false, 'Üniversite Bilgi İşlem duyurusu. Şifrenizi kimseyle paylaşmayın. Bakım salı günü tamamlanacak.', 'Mesaj şifreyi paylaşmama uyarısı veriyor ve herhangi bir bilgi istemiyor.'],
  [true, 'Kargo kaydını güncellemek için kart numaranı ve CVV kodunu gir. https://teslim.invalid/kayit', 'Kargo bahanesiyle kart bilgileri isteniyor.'],
  [false, 'Sevgili öğrenci, kütüphanenin çalışma saatleri panoda yayımlandı. Giriş için öğrenci kartını yanında bulundur.', 'Genel hitap toplu duyurularda kullanılabilir. İstenen tek şey öğrenci kartını yanında bulundurmak.'],
  [true, 'Yazıcı ayarları ektedir. Kurulum için kilavuz.pdf.exe dosyasını aç.', 'Dosyanın son uzantısı çalıştırılabilir bir dosyaya işaret ediyor.'],
  [true, 'Kimden: Üniversite Bilgi İşlem <kayit@duyuru.example>\nDers kaydını buradan güncelle. https://0rnek.edu.tr/kayit', 'Bağlantıda okulun adındaki o harfi yerine sıfır kullanılmış.'],
  [false, 'Burs birimi duyurusu. Başvuru sonuçlarının açıklanacağı tarih bölüm panosunda yer alıyor.', 'Duyuru yalnızca sonuç takviminin yerini bildiriyor.'],
  [true, 'Son uyarı! Kayıt onayı için QR kodu okut ve istenen SMS kodunu gir.', 'Zaman baskısı altında doğrulama kodu isteniyor.']
];
