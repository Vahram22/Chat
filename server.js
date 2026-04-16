import express from 'express';
import cors from 'cors';
import { Groq } from 'groq-sdk';
import dotenv from 'dotenv';
import mysql from 'mysql2/promise';
import path from 'path';
import { fileURLToPath } from 'url';

import nodemailer from 'nodemailer'; // // ՆՈՐ - Ավելացրու սա
import jwt from 'jsonwebtoken';       // // ՆՈՐ - Ավելացրու սա

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Կարևոր է՝ նախ բեռնել dotenv-ը, հետո օգտագործել փոփոխականները
dotenv.config({ path: './key.env' });

const app = express();
app.use(cors());
app.use(express.json());

// MySQL Pool-ի ստեղծում
const db = await mysql.createPool({
  host: process.env.DB_HOST,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
});

// // ՆՈՐ - Nodemailer-ի ստեղծումը հենց այստեղ՝ DB-ից հետո
const transporter = nodemailer.createTransport({
  host: 'smtp.gmail.com',
  port: 587,
  secure: false,
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS
  },
  tls: {
    // Սա թույլ կտա շրջանցել սերտիֆիկատի սխալը
    rejectUnauthorized: false
  }
});

// // ՆՈՐ - Ստուգում ենք կապը Gmail-ի հետ
transporter.verify((error, success) => {
  if (error) {
    console.log("Email error:", error);
  } else {
    console.log("Սերվերը պատրաստ է նամակներ ուղարկել");
  }
});

// Groq Կլիենտի ստեղծում (ՃԻՇՏ ՁԵՎԸ)
const groq = new Groq({
  apiKey: process.env.GROQ_API_KEY
});

// Ստատիկ ֆայլերի սպասարկում
app.use(express.static(__dirname));

// --- Գրանցում ---
// --- Գրանցում ---
app.post('/register', async (req, res) => {
  const { username, email, password } = req.body;
  console.log("1. Գրանցման հարցում ստացվեց:", email);
  try {
    // 1. Պահպանում ենք տվյալները բազայում
    const [result] = await db.execute(
      'INSERT INTO users (username, email, password) VALUES (?, ?, ?)',
      [username, email, password]
    );
    console.log("2. Տվյալները պահվեցին բազայում");
    // 2. Գեներացնում ենք հաստատման թոքեն (գործում է 1 ժամ)
    const verificationToken = jwt.sign(
      { email: email },
      process.env.JWT_SECRET,
      { expiresIn: '1h' }
    );
    console.log("3. Թոքենը ստեղծվեց");
    // server.js-ի մեջ /register route-ում
    const verificationUrl = `http://34.229.151.29:5000/verify-email?token=${verificationToken}`;

    // 4. Ուղարկում ենք նամակը
    await transporter.sendMail({
      from: '"Psych Support Bot" <psych.support.bot@gmail.com>',
      to: email,
      subject: 'Հաստատեք ձեր էլեկտրոնային հասցեն',
      html: `
                <div style="font-family: Arial, sans-serif; border: 1px solid #ddd; padding: 20px;">
                    <h2>Բարև, ${username}!</h2>
                    <p>Շնորհակալություն գրանցվելու համար։ Խնդրում ենք հաստատել ձեր էլեկտրոնային հասցեն՝ սեղմելով ստորև կոճակին.</p>
                    <a href="${verificationUrl}" style="background-color: #4CAF50; color: white; padding: 10px 20px; text-decoration: none; border-radius: 5px;">Հաստատել հասցեն</a>
                    <p style="margin-top: 20px; font-size: 12px; color: #777;">Այս հղումը կլինի վավեր 1 ժամ։</p>
                </div>
            `
    });
    console.log("4. Նամակն ուղարկվեց");
    res.json({ message: "Հաստատման նամակն ուղարկված է։ Ստուգեք ձեր էլեկտրոնային փոստը։" });

  } catch (error) {
    console.error("Գրանցման սխալ:", error.message);
    res.status(400).send("Գրանցումը չհաջողվեց։ Հնարավոր է մաիլը արդեն օգտագործված է։");
  }
});
// Սա այն հատվածն է, որը կաշխատի, երբ սեղմես Gmail-ի հղումը
app.get('/verify-email', async (req, res) => {
  const { token } = req.query;

  try {
    // Ստուգում ենք թոքենը
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    
    // Թարմացնում ենք բազան ավտոմատ
    await db.execute('UPDATE users SET is_verified = 1 WHERE email = ?', [decoded.email]);

    // Ցույց ենք տալիս սիրուն հաղորդագրություն բրաուզերում
    res.send(`
      <div style="text-align: center; font-family: sans-serif; margin-top: 50px;">
        <h1 style="color: green;">Շնորհավոր!</h1>
        <p>Ձեր էլեկտրոնային հասցեն հաստատվեց։ Այժմ կարող եք մուտք գործել կայք:</p>
      </div>
    `);
  } catch (error) {
    res.status(400).send("Հղումը սխալ է կամ ժամկետանց:");
  }
});
// --- Մուտք ---
app.post('/login', async (req, res) => {
    const { email, password } = req.body;

    try {
        const [users] = await db.execute('SELECT * FROM users WHERE email = ?', [email]);
        
        if (users.length === 0) {
            // Ուղարկում ենք տեքստ, որպեսզի Frontend-ի alert-ը սիրուն լինի
            return res.status(401).send("Օգտատերը չի գտնվել");
        }

        const user = users[0];

        // 1. Ստուգում ենք՝ արդյոք մաիլը հաստատված է
        if (user.is_verified === 0) {
            return res.status(403).send("Մուտքն արգելված է։ Խնդրում ենք նախ հաստատել ձեր էլեկտրոնային հասցեն։");
        }

        // 2. Գաղտնաբառի ստուգում
        // Եթե հետագայում bcrypt օգտագործես, այստեղ պետք է լինի bcrypt.compare
        if (user.password === password) {
            // Ուղարկում ենք id-ն և username-ը, որը սպասում է App.js-ը
            res.json({ 
                id: user.id, 
                username: user.username,
                message: "Բարի գալուստ!" 
            });
        } else {
            res.status(401).send("Սխալ գաղտնաբառ");
        }

    } catch (error) {
        console.error(error);
        res.status(500).send("Սերվերի ներքին սխալ");
    }
});

// --- Չատ ---
app.post('/chat', async (req, res) => {
  try {
    const { messages, userId } = req.body;
    if (!userId) return res.status(401).send("Օգտատերը վավերացված չէ");

    const userMessage = messages[messages.length - 1].content;

    // Groq-ի կանչը
    const completion = await groq.chat.completions.create({
      model: "llama-3.3-70b-versatile",
      messages: [
        { role: "system", content: "Դու էմպատիկ հոգեբան ես: Խոսիր հայերեն:" },
        ...messages
      ],
    });

    const aiResponse = completion.choices[0].message;

    // Պահպանում ենք բազայում
    await db.execute(
      'INSERT INTO chat_history (user_id, role, content) VALUES (?, ?, ?)',
      [userId, 'user', userMessage]
    );

    await db.execute(
      'INSERT INTO chat_history (user_id, role, content) VALUES (?, ?, ?)',
      [userId, 'assistant', aiResponse.content]
    );

    res.json(aiResponse);
  } catch (error) {
    console.error("Chat Error:", error);
    res.status(500).send("Սերվերի սխալ");
  }
});

// --- Պատմության բեռնում ---
app.get('/chat-history/:userId', async (req, res) => {
  try {
    const userId = req.params.userId;
    const [results] = await db.execute(
      "SELECT role, content FROM chat_history WHERE user_id = ? ORDER BY created_at ASC",
      [userId]
    );
    res.json(results);
  } catch (error) {
    res.status(500).send("Չհաջողվեց բեռնել պատմությունը");
  }
});

// Բոլոր այլ հարցումների համար ուղարկել index.html
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'index.html'));
});

app.listen(5000, '0.0.0.0', () => console.log('Backend-ը միացավ 5000 պորտով'));