GeoScout Offline Bundle — Raspberry Pi 4B (4GB)
================================================

How to run from a USB flash drive (100% offline, NO internet needed):

1. Copy your Teachable Machine model file into the "model" folder:
   - model/model_unquant.tflite   (or model.tflite)
   - model/labels.txt             (already included with your 12 rocks!)

2. Plug the USB flash drive into your Raspberry Pi 4B.
   Open Terminal inside the GeoScout-Pi folder and run:

       bash run_pi.sh

   (or:  python3 start_pi.py)

3. Open Chromium on the Raspberry Pi and go to:

       http://localhost:5000

   Tip: Always use http://localhost:5000 on the Raspberry Pi so Chromium allows
   live camera access (getUserMedia). The Teachable Machine model in model/
   loads automatically when the page opens.

------------------------------------------------
طريقة التشغيل من الفلاشة على Raspberry Pi 4B:

1. انسخ ملف الموديل (model_unquant.tflite) داخل مجلد model/ بجانب ملف labels.txt.
2. وصّل الفلاشة بالـ Raspberry Pi وافتح Terminal داخل مجلد GeoScout-Pi.
3. شغّل الأمر:
       bash run_pi.sh
4. افتح متصفح Chromium على الرابط:
       http://localhost:5000
   (الموقع هيشتغل أوفلاين بالكامل بالـ 12 صخر وصورهم وموديل Teachable Machine تلقائيًا!)
