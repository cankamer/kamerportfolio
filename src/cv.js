// The CV as data. tools/cv.mjs turns it into the two PDFs.
import { LINKS } from './content.js';

const DATA = {
  tr: {
    role: 'Bilgisayar mühendisliği öğrencisi, İstanbul',
    sections: [
      { title: 'Eğitim', items: [{ name: 'Yıldız Teknik Üniversitesi', note: 'Bilgisayar Mühendisliği, mezuniyet 2030' }] },
      { title: 'Deneyim', items: [
        { name: 'Haneko', note: 'Kurucu ortak', link: LINKS.haneko, tech: 'Next.js, React, Express, Supabase, PostgreSQL, pgvector, iyzico', text: 'Küçük işletmelerle mali müşavirleri buluşturan web platformu.', points: [
          'İşletme, mali müşavir ve yönetici için üç ayrı panel; üç katmanlı yetki kontrolü.',
          'PostgreSQL üzerinde Express API; her tabloda satır düzeyinde güvenlik.',
          'Fatura tekrarı, kredi iadesi ve gece alınan şifreli yedek için arka plan işleri.',
          'Mali geçmişe, son tarihlere ve ilerlemeye göre hesaplanan işletme sağlık puanı.',
        ] },
        { name: 'CASMarine', note: 'Yüksek seviyeli yazılım birimi, haberleşme', link: LINKS.casmarine, tech: 'Python, UDP, OpenCV, NumPy, Jetson Nano, STM32F303, Altium Designer', text: 'Üniversitenin insansız su altı aracı takımı.', points: [
          'Kumandadan veri gelmediğinde programın çökmeden araca durma komutu göndermesini sağladım.',
          'İki takım arkadaşımla Jetson Nano’yu sıfırdan kurduk: işletim sistemi, ağ ve seri port.',
          'STM32 Kartı: aracın bilgisayarını motorlara ve sensörlere bağlayan iki katmanlı kontrol kartını Altium Designer’da tasarladım.',
        ] },
      ] },
      { title: 'Projeler', items: [
        { name: 'CrusoeLight', tech: 'Rust, Tauri, React, TypeScript, WLED', text: 'LED şeritleri öncelik sırasına göre yöneten Windows uygulaması. Şeritlere saniyede 40 kare gönderiyor.' },
        { name: 'Beyaz Beton', tech: 'Flutter, Dart', text: 'İstanbul metrobüsleri için canlı konum, varış süresi ve doluluk tahmini sunan mobil uygulama.' },
        { name: 'Tab2Share', tech: 'Rust, Tauri, React, TypeScript', link: LINKS.tab2share, text: 'Gitaristler için tab ve akor düzenleyici. Tabları videolar için şeffaf görsel olarak dışa aktarıyor.' },
        { name: 'DragWheel', tech: 'C#, WPF', text: 'Görsel, video, ses, PDF ve belgeleri sürükleyip bırakarak dönüştüren Windows uygulaması.' },
      ] },
      { title: 'Etkinlikler', items: [
        { name: '100 StaryUP Hackathon', note: '2026', text: 'Takımımla 48 saatte, lojistik işlerini otomatikleştiren bir yapay zekâ prototipi geliştirdik.' },
        { name: 'Teknofest, yapay zekâ kategorisi', note: '2022–2024', text: 'Bilgisayarlı görüyle kanser tespiti projesi. Önce takım kaptanı, sonra takım üyesi.' },
        { name: 'Deneyap Teknoloji Atölyeleri', note: '2021–2023', text: 'Robotik, nesnelerin interneti ve gömülü sistemler eğitimi.' },
      ] },
    ],
  },
  en: {
    role: 'Computer engineering student, Istanbul',
    sections: [
      { title: 'Education', items: [{ name: 'Yıldız Technical University', note: 'Computer Engineering, class of 2030' }] },
      { title: 'Experience', items: [
        { name: 'Haneko', note: 'Co-founder', link: LINKS.haneko, tech: 'Next.js, React, Express, Supabase, PostgreSQL, pgvector, iyzico', text: 'A web platform that brings small companies and finance professionals together.', points: [
          'Three dashboards for companies, accountants and admins, with access checked in three layers.',
          'An Express API over PostgreSQL, with row-level security on every table.',
          'Background jobs that retry invoices, refund credits and make an encrypted nightly backup.',
          'A company health score based on financial history, deadlines and progress.',
        ] },
        { name: 'CASMarine', note: 'High-level software unit, communications', link: LINKS.casmarine, tech: 'Python, UDP, OpenCV, NumPy, Jetson Nano, STM32F303, Altium Designer', text: 'The university’s underwater vehicle team.', points: [
          'Changed the program so that it tells the vehicle to stop, instead of crashing, when the gamepad sends no data.',
          'Set up a Jetson Nano from scratch with two teammates: operating system, network and serial port.',
          'STM32 Board: designed the two-layer controller board that connects the vehicle’s computer to its motors and sensors in Altium Designer.',
        ] },
      ] },
      { title: 'Projects', items: [
        { name: 'CrusoeLight', tech: 'Rust, Tauri, React, TypeScript, WLED', text: 'A Windows app that runs LED strips by priority and sends them 40 frames a second.' },
        { name: 'Beyaz Beton', tech: 'Flutter, Dart', text: 'A mobile app with live positions, arrival times and crowding estimates for Istanbul’s metrobus.' },
        { name: 'Tab2Share', tech: 'Rust, Tauri, React, TypeScript', link: LINKS.tab2share, text: 'A tab and chord editor for guitarists that exports tabs as transparent images for videos.' },
        { name: 'DragWheel', tech: 'C#, WPF', text: 'A Windows app that converts images, video, audio, PDF and documents by drag and drop.' },
      ] },
      { title: 'Activities', items: [
        { name: '100 StaryUP Hackathon', note: '2026', text: 'My team built an AI prototype that automates logistics work in 48 hours.' },
        { name: 'Teknofest, AI category', note: '2022–2024', text: 'A cancer detection project with computer vision. First team captain, then team member.' },
        { name: 'Deneyap Technology Workshops', note: '2021–2023', text: 'Training in robotics, IoT and embedded systems.' },
      ] },
    ],
  },
};

export const cv = (lang) => ({ name: 'Kamer Can', role: DATA[lang].role, email: LINKS.email, links: [LINKS.github, LINKS.linkedin], sections: DATA[lang].sections });
