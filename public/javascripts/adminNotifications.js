/**
 * ระบบแจ้งเตือนสำหรับแอดมิน
 * จัดการการแจ้งเตือนแชทแบบเรียลไทม์สำหรับแอดมิน
 */

document.addEventListener('DOMContentLoaded', () => {
    // รับ ID แอดมินจากหน้าเว็บ
    const adminData = document.getElementById('admin-data');
    const adminId = adminData ? adminData.dataset.adminId : null;
    
    if (!adminId) {
        console.error('ไม่พบข้อมูล ID แอดมินในหน้าเว็บ');
        return;
    }
    
    // เชื่อมต่อกับ socket.io
    const socket = io();
    
    // ตัวแปรเก็บข้อมูลการแจ้งเตือน
    let notificationCache = [];
    
    // เข้าร่วมห้องเฉพาะของแอดมิน
    socket.on('connect', () => {
        console.log('แอดมินเชื่อมต่อกับระบบแจ้งเตือนแชทแล้ว');
        socket.emit('joinAdminRoom', adminId);
        
        // โหลดข้อมูลการแจ้งเตือนที่เก็บไว้ใน localStorage
        loadCachedNotifications();
    });
    
    // จัดการเมื่อมีการแจ้งเตือนแชทใหม่
    socket.on('newChatNotification', (notification) => {
        console.log('ได้รับการแจ้งเตือนแชทใหม่:', notification);
        
        // อัพเดทจำนวนการแจ้งเตือน
        const notificationCount = document.getElementById('notificationCount');
        if (notificationCount) {
            const count = parseInt(notificationCount.textContent) || 0;
            notificationCount.textContent = count + 1;
            
            // เพิ่มเอฟเฟกต์พัลส์
            notificationCount.classList.add('notification-pulse');
            setTimeout(() => {
                notificationCount.classList.remove('notification-pulse');
            }, 1000);
        }
        
        // จัดรูปแบบการแจ้งเตือนสำหรับการแสดงผล
        const formattedNotification = {
            id: notification.id,
            is_read: 0,
            name: notification.senderUsername,
            image_url: notification.senderImage || '/uploads/default-user.png',
            content: notification.message,
            related_id: notification.chatId,
            sender_id: notification.senderId,
            created_at: notification.timestamp || new Date().toISOString()
        };
        
        // เพิ่มการแจ้งเตือนลงในแคช
        addNotificationToCache(formattedNotification);
        
        // เพิ่มการแจ้งเตือนในรายการ UI
        renderNotificationToUI(formattedNotification);
    });
    
    // ฟังก์ชันเพิ่มการแจ้งเตือนลงในแคชและ localStorage
    function addNotificationToCache(notification) {
        // ตรวจสอบว่ามีการแจ้งเตือนนี้อยู่แล้วหรือไม่ (ป้องกันการซ้ำ)
        const existingIndex = notificationCache.findIndex(item => item.id === notification.id);
        
        if (existingIndex !== -1) {
            // ถ้ามีอยู่แล้ว ให้อัพเดทข้อมูล
            notificationCache[existingIndex] = notification;
        } else {
            // ถ้ายังไม่มี ให้เพิ่มใหม่ที่ตำแหน่งแรกของอาร์เรย์ (แสดงล่าสุดก่อน)
            notificationCache.unshift(notification);
        }
        
        // จำกัดจำนวนการแจ้งเตือนในแคช (เช่น เก็บแค่ 50 รายการล่าสุด)
        if (notificationCache.length > 50) {
            notificationCache = notificationCache.slice(0, 50);
        }
        
        // บันทึกลงใน localStorage
        try {
            localStorage.setItem(`adminNotifications_${adminId}`, JSON.stringify(notificationCache));
        } catch (error) {
            console.error('ไม่สามารถบันทึกการแจ้งเตือนลง localStorage:', error);
        }
    }
    
    // ฟังก์ชันโหลดข้อมูลการแจ้งเตือนจาก localStorage
    function loadCachedNotifications() {
        try {
            const cachedData = localStorage.getItem(`adminNotifications_${adminId}`);
            if (cachedData) {
                notificationCache = JSON.parse(cachedData);
                
                // อัพเดทจำนวนการแจ้งเตือนที่ยังไม่ได้อ่าน
                updateUnreadCount();
                
                // แสดงการแจ้งเตือนจากแคชทันที
                renderCachedNotifications();
                
                console.log(`Loaded ${notificationCache.length} notifications from cache`);
            } else {
                console.log('No cached notifications found, loading from API');
                loadNotifications(); // โหลดข้อมูลจาก API ถ้าไม่มีข้อมูลในแคช
            }
        } catch (error) {
            console.error('เกิดข้อผิดพลาดในการโหลดข้อมูลแคชการแจ้งเตือน:', error);
            notificationCache = [];
            loadNotifications(); // โหลดข้อมูลจาก API เมื่อเกิดข้อผิดพลาด
        }
    }
    
    // ฟังก์ชันนับจำนวนการแจ้งเตือนที่ยังไม่ได้อ่าน
    function updateUnreadCount() {
        // Filter unread notifications from cache - ONLY CHAT messages
        const unreadCount = notificationCache.filter(item => {
            // Check if it's a chat notification AND unread
            return (
                (item.is_read === 0 || !item.is_read) && 
                isChatNotification(item)
            );
        }).length;
        
        // Update the notification counter
        const notificationCount = document.getElementById('notificationCount');
        if (notificationCount) {
            notificationCount.textContent = unreadCount;
            
            // Add or remove pulse effect based on unread count
            if (unreadCount > 0) {
                notificationCount.classList.add('notification-badge-active');
            } else {
                notificationCount.classList.remove('notification-badge-active');
            }
        }
        
        console.log(`Updated unread chat notification count: ${unreadCount}`);
    }
    
    // ฟังก์ชันเพิ่มการแจ้งเตือนลงใน UI
    function renderNotificationToUI(notification) {
        const notificationList = document.getElementById('notificationItemsList');
        if (notificationList) {
            // ลบข้อความ "ไม่มีข้อความใหม่" ถ้ามี
            const emptyNotification = notificationList.querySelector('.notification-empty');
            if (emptyNotification) {
                notificationList.innerHTML = '';
            }
            
            // สร้างและเพิ่มรายการการแจ้งเตือน
            const listItem = createChatNotificationItem(notification);
            
            // เพิ่มที่ด้านบนของรายการ
            if (notificationList.firstChild) {
                notificationList.insertBefore(listItem, notificationList.firstChild);
            } else {
                notificationList.appendChild(listItem);
            }
        }
    }
    
    // สร้างรายการการแจ้งเตือนแชท
    function createChatNotificationItem(notification) {
        const listItem = document.createElement('li');
        listItem.className = `notification-item ${notification.is_read ? 'read' : 'unread'}`;
        listItem.dataset.id = notification.id;
        
        // จัดรูปแบบเวลา
        const timeElapsed = notification.timeElapsed || 
                            formatRelativeTime(notification.created_at || notification.sent_at);
        
        // ดึงข้อมูลผู้ส่ง
        const senderName = notification.name || 
                          notification.sender_name || 
                          notification.sender_username || 
                          'ผู้ใช้';
        
        // ดึงรูปภาพผู้ส่ง
        const senderImage = notification.image_url || 
                            notification.sender_image || 
                            '/uploads/default-user.png';
        
        // ดึงข้อความ - แก้ไขการแสดงผลข้อความและการจัดการรูปภาพ
        const messageContent = notification.content || 
                              (notification.message ? notification.message.replace(/^.*?(ส่งข้อความ:?|ส่งรูปภาพ:?)/, '').trim() : '');
        
        // ดึง ID ผู้ส่ง
        const senderId = notification.sender_id || 
                        notification._senderId || 
                        notification.related_id;
        
        // ตรวจสอบว่ามีรูปภาพหรือไม่
        const hasImage = notification.has_image === 1 || 
                        (messageContent && messageContent.includes('[Image:'));
        
        // สร้าง HTML สำหรับรายการแจ้งเตือน
        listItem.innerHTML = `
            <a href="/adminChatID?senderId=${senderId}" class="notification-link">
                <div class="notification-icon">
                    <img src="${senderImage}" class="notification-avatar" alt="${senderName}">
                    ${hasImage ? '<div class="notification-badge"><i class="far fa-image"></i></div>' : ''}
                </div>
                <div class="notification-content">
                    <h5>${senderName}</h5>
                    <p class="notification-message-preview">${messageContent}</p>
                    <small>${timeElapsed}</small>
                </div>
            </a>
            <button class="notification-mark-read" data-id="${notification.id}" title="ทำเครื่องหมายว่าอ่านแล้ว">
                <i class="fas fa-check"></i>
            </button>
        `;
        
        // เพิ่มการจัดการคลิกปุ่มทำเครื่องหมายว่าอ่านแล้ว
        const markReadBtn = listItem.querySelector('.notification-mark-read');
        if (markReadBtn) {
            markReadBtn.addEventListener('click', function(e) {
                e.preventDefault();
                e.stopPropagation();
                
                const notificationId = this.dataset.id;
                
                // ส่งคำขอ API เพื่อทำเครื่องหมายว่าอ่านแล้ว
                fetch('/api/admin/notifications/read', {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json'
                    },
                    body: JSON.stringify({ notificationId })
                })
                .then(response => response.json())
                .then(data => {
                    if (data.success) {
                        // ปรับปรุง UI
                        listItem.classList.remove('unread');
                        listItem.classList.add('read');
                        
                        // อัพเดทข้อมูลในแคช
                        const notificationIndex = notificationCache.findIndex(item => item.id == notificationId);
                        if (notificationIndex !== -1) {
                            notificationCache[notificationIndex].is_read = 1;
                            // บันทึกลงใน localStorage
                            localStorage.setItem(`adminNotifications_${adminId}`, JSON.stringify(notificationCache));
                        }
                        
                        // ลดจำนวนการแจ้งเตือนที่ยังไม่ได้อ่าน
                        updateUnreadCount();
                    }
                })
                .catch(error => {
                    console.error('Error marking notification as read:', error);
                });
            });
        }
        
        return listItem;
    }

    // จัดรูปแบบเวลาเป็นแบบอ่านง่าย
    function formatRelativeTime(timestamp) {
        if (!timestamp) return 'ไม่ระบุเวลา';
        
        const now = new Date();
        const date = new Date(timestamp);
        
        // ตรวจสอบวันที่ไม่ถูกต้อง
        if (isNaN(date.getTime())) return 'ไม่ระบุเวลา';
        
        const diffMs = now - date;
        const diffSec = Math.floor(diffMs / 1000);
        const diffMin = Math.floor(diffSec / 60);
        const diffHour = Math.floor(diffMin / 60);
        const diffDay = Math.floor(diffHour / 24);
        const diffWeek = Math.floor(diffDay / 7);
        const diffMonth = Math.floor(diffDay / 30);
        
        // จัดการกับวันที่ในอนาคต (ควรจะเกิดขึ้นน้อย)
        if (diffSec < 0) return 'เมื่อสักครู่';
        
        // จัดรูปแบบตามเวลาที่ผ่านมา
        if (diffSec < 60) {
            return 'เมื่อสักครู่';
        } else if (diffMin < 60) {
            return `${diffMin} นาทีที่แล้ว`;
        } else if (diffHour < 24) {
            return `${diffHour} ชั่วโมงที่แล้ว`;
        } else if (diffDay === 1) {
            return 'เมื่อวาน';
        } else if (diffDay < 7) {
            return `${diffDay} วันที่แล้ว`;
        } else if (diffWeek < 4) {
            return `${diffWeek} สัปดาห์ที่แล้ว`; // Fixed missing closing quote
        } else if (diffMonth < 12) {
            return `${diffMonth} เดือนที่แล้ว`;
        } else {
            // สำหรับข้อความเก่ามาก ใช้วันที่จริง
            return date.toLocaleDateString('th-TH', {
                year: 'numeric',
                month: 'short',
                day: 'numeric'
            });
        }
    }
    
    // ฟังก์ชันโหลดการแจ้งเตือนแชทจาก API
    function loadNotifications() {
        // แสดงการโหลด
        const notificationList = document.getElementById('notificationItemsList');
        if (notificationList) {
            // ถ้ารายการว่างเปล่า ให้แสดงการโหลด
            if (notificationList.childElementCount === 0) {
                notificationList.innerHTML = '<li class="notification-loading">กำลังโหลดข้อความ...</li>';
            }
        }
        
        // เปลี่ยน URL ให้ตรงกับ API endpoint ที่มีอยู่จริง
        fetch('/api/admin/notifications/chat')
            .then(response => {
                if (!response.ok) {
                    throw new Error('การตอบสนองเครือข่ายไม่เป็นไปตามที่คาดหวัง');
                }
                return response.json();
            })
            .then(data => {
                console.log('โหลดการแจ้งเตือนแชทแล้ว, มี ' + (data.notifications?.length || 0) + ' รายการ');

                // อัพเดทจำนวนที่ยังไม่ได้อ่านจาก API - ใช้ค่า unreadChatCount แทน unreadCount
                if (data.unreadChatCount !== undefined) {
                    const notificationCount = document.getElementById('notificationCount');
                    if (notificationCount) {
                        notificationCount.textContent = data.unreadChatCount;
                        
                        // เพิ่มหรือลบเอฟเฟกต์พัลส์ตามจำนวน
                        if (data.unreadChatCount > 0) {
                            notificationCount.classList.add('notification-pulse');
                            setTimeout(() => {
                                notificationCount.classList.remove('notification-pulse');
                            }, 1000);
                        }
                    }
                }
                
                if (data.notifications && data.notifications.length > 0) {
                    // ประมวลผลข้อมูลการแจ้งเตือน
                    const processedNotifications = data.notifications.map(notification => {
                        // แยกข้อมูลจากข้อความถ้าจำเป็น
                        if (notification.message && !notification.content) {
                            if (notification.message.includes('ส่งข้อความถึงคุณ:')) {
                                const [sender, content] = notification.message.split('ส่งข้อความถึงคุณ:');
                                
                                // ถ้าไม่มีชื่อผู้ส่ง ให้ดึงจากข้อความ
                                if (!notification.name && sender) {
                                    const cleanSender = sender.replace(/\s*\(ID:.*?\)/g, '').trim();
                                    notification.name = cleanSender || 'ผู้ใช้';
                                }
                                
                                notification.content = content ? content.trim() : 'มีข้อความใหม่';
                            } else if (notification.message.includes('ส่งรูปภาพ')) {
                                // กรณีข้อความแจ้งว่ามีการส่งรูปภาพ
                                const sender = notification.message.split('ส่งรูปภาพ')[0].trim();
                                
                                if (!notification.name && sender) {
                                    notification.name = sender || 'ผู้ใช้';
                                }
                                
                                notification.content = 'ส่งรูปภาพ';
                                notification.has_image = 1;
                            }
                        }
                        
                        return notification;
                    });
                    
                    // อัพเดทแคชด้วยข้อมูลจาก API และบันทึกใหม่ทุกครั้ง
                    replaceNotificationsWithData(processedNotifications);
                } else {
                    console.log('API returned no notifications');
                }
                
                // แสดงการแจ้งเตือนจากแคช
                renderCachedNotifications();
            })
            .catch(error => {
                console.error('เกิดข้อผิดพลาดในการโหลดการแจ้งเตือนแชท:', error);
                
                // กรณีเกิดข้อผิดพลาด ให้แสดงข้อมูลจากแคช
                renderCachedNotifications();
            });
    }
    
    // ฟังก์ชันผสานข้อมูลจาก API กับแคชท้องถิ่น
    function mergeNotificationsWithCache(apiNotifications) {
        if (!apiNotifications || apiNotifications.length === 0) return;
        
        // สร้าง Map ของข้อมูลในแคชปัจจุบันเพื่อการค้นหาที่รวดเร็วขึ้น
        const cacheMap = new Map();
        notificationCache.forEach(notification => {
            cacheMap.set(notification.id.toString(), notification);
        });
        
        // นำข้อมูลจาก API มาประมวลผล
        apiNotifications.forEach(apiNotification => {
            const notificationId = apiNotification.id.toString();
            
            // ตรวจสอบว่ามีในแคชหรือไม่
            if (cacheMap.has(notificationId)) {
                // อัพเดทสถานะการอ่านและข้อมูลอื่นๆ จาก API
                const cachedNotification = cacheMap.get(notificationId);
                cachedNotification.is_read = apiNotification.is_read;
                
                // อัพเดทข้อมูลเพิ่มเติมหากมี
                if (apiNotification.timeElapsed) cachedNotification.timeElapsed = apiNotification.timeElapsed;
                if (apiNotification.content) cachedNotification.content = apiNotification.content;
            } else {
                // เพิ่มการแจ้งเตือนใหม่จาก API (โดยไม่ใช้ unshift เพื่อรักษาลำดับจาก API)
                notificationCache.push(apiNotification);
            }
        });
        
        // เรียงข้อมูลตามเวลาล่าสุด
        notificationCache.sort((a, b) => {
            const dateA = new Date(a.created_at || a.sent_at || 0);
            const dateB = new Date(b.created_at || b.sent_at || 0);
            return dateB - dateA; // เรียงจากใหม่ไปเก่า
        });
        
        // บันทึกข้อมูลที่อัพเดทแล้วลงใน localStorage
        localStorage.setItem(`adminNotifications_${adminId}`, JSON.stringify(notificationCache));
    }
    
    // เพิ่มฟังก์ชันใหม่สำหรับแทนที่การแจ้งเตือนทั้งหมดด้วยข้อมูลจาก API
    function replaceNotificationsWithData(apiNotifications) {
        if (!apiNotifications || apiNotifications.length === 0) {
            console.log('No API notifications to replace cache with');
            return;
        }
        
        // แทนที่แคชด้วยข้อมูลใหม่จาก API ทั้งหมด
        notificationCache = [...apiNotifications];
        
        // เรียงข้อมูลตามเวลาล่าสุด
        notificationCache.sort((a, b) => {
            const dateA = new Date(a.created_at || a.sent_at || 0);
            const dateB = new Date(b.created_at || b.sent_at || 0);
            return dateB - dateA; // เรียงจากใหม่ไปเก่า
        });
        
        // จำกัดจำนวนการแจ้งเตือนในแคช (เก็บแค่ 100 รายการล่าสุด)
        if (notificationCache.length > 100) {
            notificationCache = notificationCache.slice(0, 100);
        }
        
        // บันทึกลงใน localStorage ทุกครั้ง
        try {
            localStorage.setItem(`adminNotifications_${adminId}`, JSON.stringify(notificationCache));
            console.log(`Saved ${notificationCache.length} notifications to cache`);
        } catch (error) {
            console.error('ไม่สามารถบันทึกการแจ้งเตือนลง localStorage:', error);
            // อาจจะลองลบข้อมูลเก่าและบันทึกใหม่ถ้าเกิดข้อผิดพลาด
            try {
                localStorage.removeItem(`adminNotifications_${adminId}`);
                localStorage.setItem(`adminNotifications_${adminId}`, JSON.stringify(notificationCache.slice(0, 50)));
                console.log('Saved reduced notification set to cache after error');
            } catch (e) {
                console.error('ไม่สามารถบันทึกการแจ้งเตือนลง localStorage แม้หลังจากลดขนาด:', e);
            }
        }
    }
    
    // ฟังก์ชันแสดงการแจ้งเตือนจากแคช
    function renderCachedNotifications() {
        const notificationList = document.getElementById('notificationItemsList');
        if (!notificationList) return;
        
        // ล้างรายการที่มีอยู่
        notificationList.innerHTML = '';
        
        if (notificationCache.length > 0) {
            // เพิ่มแต่ละการแจ้งเตือนจากแคช
            notificationCache.slice(0, 20).forEach(notification => { // แสดงแค่ 20 รายการล่าสุด
                const listItem = createChatNotificationItem(notification);
                notificationList.appendChild(listItem);
            });
        } else {
            // แสดงข้อความไม่มีการแจ้งเตือน
            notificationList.innerHTML = '<li class="notification-empty">ไม่มีข้อความใหม่</li>';
        }
    }
    
    // รับฟังเหตุการณ์เมื่อมีการรีเซ็ตจำนวนการแจ้งเตือน
    socket.on('resetNotificationCount', () => {
        const notificationCount = document.getElementById('notificationCount');
        if (notificationCount) {
            notificationCount.textContent = '0';
            
            // ตั้งค่าทุกการแจ้งเตือนในแคชเป็นอ่านแล้ว
            notificationCache.forEach(notification => {
                notification.is_read = 1;
            });
            
            // บันทึกลงใน localStorage
            localStorage.setItem(`adminNotifications_${adminId}`, JSON.stringify(notificationCache));
            
            // อัพเดท UI การแจ้งเตือน
            renderCachedNotifications();
        }
    });

    // Listen for user notification reset events
    socket.on('resetUserNotifications', function(data) {
        const userId = data.userId;
        
        // Update notification cache - mark all notifications from this user as read
        notificationCache = notificationCache.map(notification => {
            if (notification.sender_id == userId || notification.related_id == userId) {
                notification.is_read = 1;
            }
            return notification;
        });
        
        // Save updated cache to localStorage
        localStorage.setItem(`adminNotifications_${adminId}`, JSON.stringify(notificationCache));
        
        // Recount unread notifications
        updateUnreadCount();
        
        // Re-render the notification list if it's visible
        const notificationList = document.getElementById('notificationList');
        if (notificationList && !notificationList.classList.contains('hidden')) {
            renderCachedNotifications();
        }
        
        console.log(`Reset notifications for user ${userId}`);
    });

    // Modify the notification-link click event to send the reset event
    document.addEventListener('click', function(e) {
        // Check if a notification link was clicked
        if (e.target.closest('.notification-link')) {
            const listItem = e.target.closest('.notification-item');
            if (listItem) {
                // Get the sender ID from the data attribute or from the link URL
                const link = listItem.querySelector('.notification-link');
                const url = new URL(link.href, window.location.origin);
                const senderId = url.searchParams.get('senderId');
                
                if (senderId) {
                    // Mark this notification as read
                    listItem.classList.remove('unread');
                    listItem.classList.add('read');
                    
                    // Emit event to reset notifications for this user
                    socket.emit('resetNotificationsForUser', { 
                        userId: senderId, 
                        adminId: adminId 
                    });
                    
                    console.log(`Clicked notification for sender ${senderId}, marking as read`);
                }
            }
        }
    }, true);
    
    // เริ่มต้นฟังก์ชันการทำงานของ UI
    function initializeNotificationUI() {
        // ทำให้ปุ่มการแจ้งเตือนทำงานอย่างถูกต้อง
        const notificationButton = document.getElementById('notificationButton');
        const notificationList = document.getElementById('notificationList');
        
        if (notificationButton && notificationList) {
            notificationButton.addEventListener('click', (e) => {
                e.stopPropagation();
                notificationList.classList.toggle('hidden');
                
                // โหลดการแจ้งเตือนเมื่อเปิด
                if (!notificationList.classList.contains('hidden')) {
                    // แสดงการแจ้งเตือนจากแคชก่อน แล้วค่อยโหลดจาก API
                    renderCachedNotifications();
                    
                    // โหลดข้อมูลใหม่จาก API เฉพาะเมื่อเปิดแสดงการแจ้งเตือน
                    loadNotifications();
                }
            });
            
            // ปิดรายการการแจ้งเตือนเมื่อคลิกภายนอก
            document.addEventListener('click', (e) => {
                if (!notificationButton.contains(e.target) && !notificationList.contains(e.target)) {
                    notificationList.classList.add('hidden');
                }
            });
        }

        // ตั้งค่าปุ่มกลับไปด้านบน
        const backToTopButton = document.getElementById('backToTop');
        if (backToTopButton) {
            // แสดงปุ่มเมื่อเลื่อนหน้าลง
            window.addEventListener('scroll', () => {
                if (window.pageYOffset > 300) { // แสดงหลังจากเลื่อนลงมา 300px
                    backToTopButton.classList.add('active');
                } else {
                    backToTopButton.classList.remove('active');
                }
            });
            
            // เลื่อนกลับไปด้านบนอย่างนุ่มนวลเมื่อคลิกปุ่ม
            backToTopButton.addEventListener('click', () => {
                window.scrollTo({
                    top: 0,
                    behavior: 'smooth'
                });
            });
        }

        // ตั้งค่าฟังก์ชันการทำงานของไซด์บาร์
        const sidebar = document.getElementById('sidebar');
        const sidebarToggle = document.getElementById('sidebarToggle');
        const sidebarOverlay = document.getElementById('sidebarOverlay');
        const body = document.body;

        if (sidebar && sidebarToggle && sidebarOverlay) {
            // ฟังก์ชันเปิดไซด์บาร์
            function openSidebar() {
                sidebar.classList.add('active');
                sidebarToggle.classList.add('active');
                sidebarOverlay.classList.add('active');
                body.classList.add('sidebar-open');
                
                // เปลี่ยนไอคอนเป็น X
                const icon = sidebarToggle.querySelector('i');
                if (icon) {
                    icon.classList.remove('fa-bars');
                    icon.classList.add('fa-times');
                }
                
                // ย้ายปุ่มไปด้านในไซด์บาร์ใกล้กับโลโก้
                const sidebarLogo = document.querySelector('.sidebar-logo');
                if (sidebarLogo) {
                    sidebarLogo.parentNode.appendChild(sidebarToggle);
                }
            }

            // ฟังก์ชันปิดไซด์บาร์
            function closeSidebar() {
                sidebar.classList.remove('active');
                sidebarToggle.classList.remove('active');
                sidebarOverlay.classList.remove('active');
                body.classList.remove('sidebar-open');
                
                // เปลี่ยนไอคอนกลับเป็นแถบ
                const icon = sidebarToggle.querySelector('i');
                if (icon) {
                    icon.classList.remove('fa-times');
                    icon.classList.add('fa-bars');
                }
                
                // ย้ายปุ่มกลับไปยังตำแหน่งเดิม
                const wrapper = document.querySelector('.wrapper');
                if (wrapper) {
                    wrapper.insertBefore(sidebarToggle, sidebar);
                }
            }

            // สลับไซด์บาร์เมื่อคลิกแฮมเบอร์เกอร์
            sidebarToggle.addEventListener('click', (e) => {
                e.preventDefault();
                e.stopPropagation();
                
                if (sidebar.classList.contains('active')) {
                    closeSidebar();
                } else {
                    openSidebar();
                }
            });

            // ปิดไซด์บาร์เมื่อคลิกโอเวอร์เลย์
            sidebarOverlay.addEventListener('click', closeSidebar);

            // ปิดไซด์บาร์ด้วยปุ่ม ESC
            document.addEventListener('keydown', (e) => {
                if (e.key === 'Escape' && sidebar.classList.contains('active')) {
                    closeSidebar();
                }
            });
        }

        // ตั้งค่ารายการไซด์บาร์ที่ใช้งานตามหน้าปัจจุบัน
        const currentPath = window.location.pathname;
        const sidebarItems = document.querySelectorAll('.sidebar-item');

        sidebarItems.forEach(item => {
            const path = item.getAttribute('data-path');
            if (path === currentPath) {
                item.classList.add('active');
            } else {
                item.classList.remove('active');
            }
        });
    }

    // Add a helper function to check if a notification is a chat type
    function isChatNotification(notification) {
        if (!notification) return false;
        
        // Check various indicators of chat notifications
        return (
            // Title contains chat-related keywords
            (notification.title && (
                notification.title.includes('ข้อความแชท') || 
                notification.title.includes('แชท') ||
                notification.title.includes('ข้อความใหม่')
            )) ||
            // Message contains chat-related content
            (notification.message && (
                notification.message.includes('ส่งข้อความ') ||
                notification.message.includes('แชท') ||
                notification.message.includes('ข้อความ')
            )) ||
            // Type field explicitly set to chat
            (notification.type && notification.type === 'chat')
        );
    }

    // โหลดข้อมูลแคชเมื่อโหลดหน้า
    loadCachedNotifications();
    
    // แสดงการแจ้งเตือนจากแคช
    renderCachedNotifications();
    
    // โหลดการแจ้งเตือนแชทจาก API เมื่อโหลดหน้า ทำแบบ async เพื่อไม่ให้ชะลอการแสดงหน้า
    setTimeout(() => {
        loadNotifications();
    }, 500);
    
    // เริ่มต้นฟังก์ชันการทำงานของ UI
    initializeNotificationUI();
});
