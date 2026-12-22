const db = require('../routes/db-config'); // Ensure this path is correctly pointing to your database configuration


// แบบอะซิงโครนัสที่ทำการค้นหาผู้ใช้ในฐานข้อมูลโดยใช้ id
async function findUserById(id) {
    const [users] = await db.query('SELECT * FROM users WHERE id = ?', [id]);
    if (users.length > 0) {
        return users[0];
    } else {
        throw new Error('User not found');
    }
}

async function findOrCreateUserFromGoogleProfile(profile) {
    const email = profile.emails[0].value; // ดึงอีเมลจากโปรไฟล์ของ Google
    const googleId = profile.id; // ดึง Google ID จากโปรไฟล์ของ Google

    try {
        // ตรวจสอบว่าผู้ใช้มีอยู่ในฐานข้อมูลแล้วหรือไม่
        const [existingUsers] = await db.query('SELECT * FROM users WHERE oauthId = ? OR email = ?', [googleId, email]);
        
        if (existingUsers.length > 0) {
            // ถ้าพบผู้ใช้ในฐานข้อมูลแล้ว, ส่งคืนข้อมูลของผู้ใช้
            console.log('User already exists:', existingUsers[0]);
            return existingUsers[0];
        } else {
            // ถ้าผู้ใช้ยังไม่อยู่ในฐานข้อมูล, สร้างผู้ใช้ใหม่และเพิ่มข้อมูลลงในฐานข้อมูล
            const newUser = {
                name: profile.displayName, // ชื่อของผู้ใช้จากโปรไฟล์
                email: email, // อีเมลของผู้ใช้
                authProvider: 'google', // ผู้ให้บริการการพิสูจน์ตัวตน (ในที่นี้คือ Google)
                oauthId: googleId, // Google ID ของผู้ใช้
                verified: true, // ตั้งค่าสถานะว่าอีเมลได้รับการยืนยันแล้ว
                image: profile.photos && profile.photos.length > 0 ? profile.photos[0].value : null // ตรวจสอบว่ามีรูปโปรไฟล์หรือไม่และตั้งค่าที่อยู่ URL ของรูปภาพ
            };

            // เพิ่มข้อมูลผู้ใช้ใหม่ลงในฐานข้อมูล
            const insertResult = await db.query('INSERT INTO users (name, email, authProvider, oauthId, verified, image) VALUES (?, ?, ?, ?, ?, ?)', [newUser.name, newUser.email, 'google', newUser.oauthId, true, newUser.image]);
            
            // ตรวจสอบว่าการเพิ่มข้อมูลไม่คืนค่า insertId โดยตรง
            if (!insertResult.insertId) {
                // ถ้าไม่สามารถรับ insertId ได้, ทำการเลือกข้อมูลผู้ใช้จากฐานข้อมูล
                const selectQuery = 'SELECT id FROM users WHERE email = ? LIMIT 1';
                const [selectedUsers] = await db.query(selectQuery, [newUser.email]);
                
                if (selectedUsers.length > 0) {
                    const selectedUser = selectedUsers[0];
                    console.log('Selected new user after insertion:', selectedUser);
                    newUser.id = selectedUser.id; // ตั้งค่า ID ของผู้ใช้ใหม่จากผลลัพธ์การเลือก
                    return newUser;
                } else {
                    throw new Error('Failed to retrieve new user after insertion.'); // ถ้าไม่พบผู้ใช้, ขว้างข้อผิดพลาด
                }
            } else {
                // ถ้าได้รับ insertId, ใช้มันโดยตรง
                newUser.id = insertResult.insertId;
                console.log('Inserted new user with ID:', newUser.id);
                return newUser;
            }
        }
    } catch (error) {
        console.error('Error in findOrCreateUserFromGoogleProfile:', error);
        throw new Error('Failed to insert new user into the database: ' + error.message); // ขว้างข้อผิดพลาดถ้ามีข้อผิดพลาดในการเพิ่มข้อมูล
    }
}

async function findOrCreateUserFromOAuthProfile(profile, provider) {
    // Extract profile information based on provider
    let email, name, imageUrl;
    
    if (provider === 'line') {
        // LINE profiles have a different structure
        email = profile.email || `line-${profile.id}@placeholder.com`; // LINE may not provide email
        name = profile.displayName || `LINE User ${profile.id.substring(0, 5)}`;
        imageUrl = profile.pictureUrl || profile.picture || null;
    } else {
        // For Google and other providers that follow a more standard format
        email = (profile.emails && profile.emails.length > 0) ? profile.emails[0].value : `${provider}-${profile.id}@placeholder.com`;
        name = profile.displayName || `${profile.name?.givenName || ''} ${profile.name?.familyName || ''}`.trim() || `${provider} User`;
        imageUrl = profile.photos && profile.photos.length > 0 ? profile.photos[0].value : null;
    }

    const oauthId = profile.id;

    try {
        console.log(`Processing ${provider} profile:`, { email, name, oauthId });
        
        // Check if user exists
        const [existingUsers] = await db.query('SELECT * FROM users WHERE oauthId = ? OR email = ?', [oauthId, email]);
        
        if (existingUsers.length > 0) {
            console.log(`${provider} user already exists:`, existingUsers[0]);
            return existingUsers[0];
        } else {
            // Create new user
            const newUser = {
                name: name,
                email: email,
                authProvider: provider,
                oauthId: oauthId,
                verified: true,
                image: imageUrl
            };

            console.log(`Creating new ${provider} user:`, newUser);

            const [insertResult] = await db.query(
                'INSERT INTO users (name, email, authProvider, oauthId, verified, image) VALUES (?, ?, ?, ?, ?, ?)', 
                [newUser.name, newUser.email, newUser.authProvider, newUser.oauthId, newUser.verified, newUser.image]
            );

            if (insertResult && insertResult.insertId) {
                newUser.id = insertResult.insertId;
                console.log(`New ${provider} user created with ID:`, newUser.id);
                return newUser;
            } else {
                throw new Error(`Failed to create new ${provider} user`);
            }
        }
    } catch (error) {
        console.error(`Error in ${provider} authentication:`, error);
        throw error;
    }
}

module.exports = {
    findOrCreateUserFromGoogleProfile,
    findUserById,
    findOrCreateUserFromOAuthProfile// Make sure this function name is used correctly elsewhere
};
