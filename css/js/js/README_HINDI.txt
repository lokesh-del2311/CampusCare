CAMPUSCARE – GOVERNMENT POLYTECHNIC SAKOLI
===========================================

PROJECT TECHNOLOGIES
- HTML
- CSS
- JavaScript
- Firebase Authentication (Google Login)
- Cloud Firestore (Database)
- Firebase Storage (Complaint photo upload)
- Chart.js (Complaint report chart)

Node.js install karne ki zarurat nahi hai. Website static hosting par chal sakti hai.

IMPORTANT
Firebase project ke bina Google Login, database, photo upload aur live complaint updates kaam nahi karenge.
Pehle neeche diye steps complete karein.

STEP 1 – Firebase project banayein
1. https://console.firebase.google.com/ open karein.
2. Add project par click karein. Name: campuscare-gps
3. Project create hone ke baad Web icon (</>) par click karein.
4. App nickname: CampusCare. Register app karein.
5. Firebase config copy karein.
6. Project ke js/firebase.js file mein PASTE_... values ko apni config values se replace karein.

STEP 2 – Google Login enable karein
1. Firebase Console > Authentication > Get started.
2. Sign-in method > Google > Enable.
3. Support email choose karke Save karein.
4. Authentication > Settings > Authorized domains mein apni hosting domain add karein.

STEP 3 – Firestore enable karein
1. Build > Firestore Database > Create database.
2. Start in production mode choose karein.
3. Firestore > Rules mein firestore.rules file ka content paste karke Publish karein.

STEP 4 – Storage enable karein
1. Build > Storage > Get started.
2. Storage > Rules mein storage.rules file ka content paste karke Publish karein.

STEP 5 – Main Admin banana (SECURE SETUP)
Security ke liye website se koi user khud ko Main Admin nahi bana sakta.
1. Pehle apne Google account se CampusCare par sign in karein aur student profile complete karein.
2. Firebase Console > Firestore Database > profiles collection > apne UID document ko open karein.
3. role field ko student se mainAdmin karein.
4. Document save karein, phir website se sign out/sign in karein.
Main Admin ke liye apna account hi use karein. Kisi aur ko mainAdmin na banayein.

STEP 6 – Department Admin banana
1. Department admin ko pehle Google se sign in karke profile create karni hogi.
2. Main Admin Firebase Console > Firestore > profiles > us admin ke UID document mein:
   role = admin
   department = College (ya Boys Hostel / Girls Hostel / Canteen)
3. Multiple admins ke liye alag-alag UID documents mein same department assign kar sakte hain.
4. Admin ko sign out/sign in karna hoga.
NOTE: Admin panel ka assignment form request record banata hai; actual role approval project owner Firebase Console se karta hai. Ye deliberate security control hai.

STEP 7 – Run / Host website
Easy method:
- VS Code mein Live Server extension install karein.
- CampusCare folder open karein.
- index.html par right click > Open with Live Server.
Firebase Google Auth ke liye localhost authorized domain hota hai.
College/demo deployment ke liye Firebase Hosting ya GitHub Pages use kar sakte hain. Static website hosting enough hai.

STUDENT REGISTRATION
- Full name, verified Google email, unique enrollment number, roll number
- Branch: Computer Technology, Mechanical Engineering, Civil Engineering,
  Electrical Engineering, Electronics and Communication Engineering
- Year: 1st / 2nd / 3rd
- Day Scholar / Hosteller, gender, hostel if applicable

COMPLAINT ROUTING
- Student ki academic branch complaint department decide nahi karti.
- Actual issue ke place/category se College, Boys Hostel, Girls Hostel ya Canteen select hota hai.
- Boys Hostel complaint sirf Boys Hostel students aur Girls Hostel complaint sirf Girls Hostel students submit kar sakte hain.
- Har department mein multiple admins ho sakte hain; same department ke admins ko us department ki complaints ka access hota hai.

EMAIL NOTIFICATIONS – NEXT SETUP
Abhi project mein email sender connect nahi hai. Secure email notifications ke liye Firebase Trigger Email Extension + authorized SMTP provider setup karna hoga. Email credentials ko HTML/JavaScript files mein kabhi mat daalein. Extension ko complaint create/status update events ke liye configure karna hoga. Iske liye billing/SMTP provider requirements ho sakti hain. Demo se pehle test email bhej kar verify karein.

IMPORTANT LIMITATIONS / NEXT IMPROVEMENTS
- Unique enrollment number ka client-side check demo ke liye hai; simultaneous registrations mein strict uniqueness ke liye trusted server-side function/transaction-based reservation collection add karna chahiye.
- Is starter version mein admin role secure tarike se Firebase Console se assign hota hai. Admin panel self-promotion allow nahi karta.
- Firestore composite indexes ka prompt Firebase Console de sakta hai; link open karke index create karein.
- Live admin complaint query Firestore rules se protected hai.
- Email notification abhi configured nahi; README ke email section ke hisaab se extension setup zaroori hai.

PROJECT STRUCTURE
CampusCare/
  index.html
  css/style.css
  js/firebase.js
  js/app.js
  firestore.rules
  storage.rules
  README_HINDI.txt
