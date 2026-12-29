# InventoryPro — Sistem POS, Receta, Z-Raporte, Evente & Menaxhim Inventari

Aplikacion profesional në shqip për restorante, bare dhe markete, ndërtuar me **Next.js 16 (App Router)**, **React 19**, **Tailwind CSS v4** dhe **Cloud Postgres (`pg`)** me fallback lokal JSON për zhvillim.

## Modulet Kryesore

1. **Identifikim i Detyrueshëm & Dritare Hyrjeje me Drejtori Stafi**:
   - Dritare hyrjeje gjithmonë aktive në hapje dhe pas çdo dalje/kyçjeje (`Dil`).
   - Shirit anësor majtas që grupon dinamikisht të gjithë përdoruesit e regjistruar sipas rolit: **Menaxher**, **Kamarier** dhe **Arkëtar**.
2. **Kontroll Strikt Aksesesh sipas Rolit (RBAC)**:
   - **Menaxher**: Kontroll i plotë — i vetmi rol që lejohet të modifikojë ose anulojë porosi të dërguara, të ndryshojë fjalëkalime dhe të menaxhojë stafin, recetat dhe cilësimet (i zbatuar në UI dhe në API me `403 Forbidden`).
   - **Kamarier & Arkëtar**: Operacione ditore të tavolinave, faturave të klientëve, regjistrim firoje dhe printim raportesh ditore pa mundësi modifikimi/anulimi të porosive të dërguara apo fjalëkalimeve.
3. **Drejtim Automatik Printimi në 3 Stacione (80mm)**:
   - **Printeri i Barit**: Të gjitha pijet (`station: "bar"`).
   - **Printeri i Kuzhinës**: Të gjitha ushqimet (`station: "kitchen"`).
   - **Printeri i Klientit**: Fatura e plotë përmbledhëse e tavolinës me pije + ushqime + llogaritje TVSH.
4. **Fatura e Klientit me Kod QR Modular**:
   - Gjenerim automatik i kodit **QR (SVG)** në fund të çdo fature klienti dhe fature eventi.
   - Shabllon modular `fiscalQrTemplate` në Cilësimet e Biznesit (`{NIPT}`, `{ORDER_NO}`, `{IIC}`, `{TOTAL}`, `{TIMESTAMP}`, etj.) gati për integrim me URL verifikimi fiskal / NIPT pa ndryshuar kodin e faturës.
5. **Raporte Ditore (Z-Raport), Fatura Kamarieri, Xhiro Mujore & Mysafirët**:
   - **Z-Raport Ditor (80mm)**: Xhiro totale e ditës + detajimi i çdo produkti të shitur + totali i mysafirëve.
   - **Fatura Ditore sipas Kamarierit (80mm)**: Shitjet dhe produktet e çdo kamarieri veçmas.
   - **Xhiro Mujore & Mysafirët**: Agregim mujor i shitjeve, fitimit bruto dhe totalit të mysafirëve (`Guest Arrivals`).
6. **Eventet & Menutë Fikse**:
   - Seksion i veçuar **Eventet** që nuk ngarkon tavolinat e shërbimit ditor.
   - **Menutë Fikse** me çmim **për person (`PER_PERSON`)** ose **çmim fiks pakete (`FLAT`)**, zbritje automatike stoku, fletë përgatitjeje Bar/Kuzhinë, faturë klienti me QR dhe përfshirje në raportet e xhiros dhe mysafirëve.

## Konfigurimi në Vercel

Aplikacioni lidhet automatikisht me **Cloud Postgres** kur variabla `DATABASE_URL` ose `POSTGRES_URL` është e konfiguruar në Vercel Project Settings.
