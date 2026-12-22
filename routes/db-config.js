
const mysql = require('mysql2/promise'); // นำเข้าไลบรารี mysql2/promise ที่ใช้สำหรับการเชื่อมต่อและดำเนินการกับฐานข้อมูล MySQL โดยใช้ Promises
const dotenv = require('dotenv').config(); // โหลดค่า configuration จากไฟล์ .env เข้าสู่ตัวแปร process.env

// การใช้ Pool Connections: Pool connections ที่สร้างขึ้นจะจัดการเชื่อมต่อและปลดเชื่อมต่อกับฐานข้อมูลอัตโนมัติ โดยกำหนด options เช่น waitForConnections, connectionLimit, และ queueLimit เพื่อควบคุมการทำงานของ pool connections
const pool = mysql.createPool({
  host: process.env.DATABASE_HOST,
  user: process.env.DATABASE_USER,
  password: process.env.DATABASE_PASSWORD,
  database: process.env.DATABASE,
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0
});

// บันทึกรายละเอียดการเชื่อมต่อฐานข้อมูล
console.log('Database host:', process.env.DATABASE_HOST); //แสดงข้อมูล host ของฐานข้อมูลในคอนโซลเพื่อการตรวจสอบ
console.log('Database user:', process.env.DATABASE_USER);
console.log('Database:', process.env.DATABASE);


module.exports = pool;












//  DATABASE_HOST, DATABASE_USER, และ DATABASE_PASSWORD มาสร้าง pool ของการเชื่อมต่อฐานข้อมูล MySQL