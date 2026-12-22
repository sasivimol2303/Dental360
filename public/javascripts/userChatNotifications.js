/**
 * User Chat Notifications
 * Handles real-time notifications when an admin sends messages to a user
 */

document.addEventListener('DOMContentLoaded', () => {
    // Get user ID from page data
    const userData = document.getElementById('user-data');
    const userId = userData ? userData.dataset.userId : null;
    
    if (!userId) {
        console.error('User ID not found in page data');
        return;
    }
    
    // Connect to socket.io
    const socket = io();
    
    // Cache for notifications
    let notificationCache = [];
    
    // Join user room for receiving notifications
    socket.on('connect', () => {
        console.log('User connected to chat notification system');
        socket.emit('joinUserRoom', userId);
        
        // Load cached notifications
        loadCachedNotifications();
    });
    
    // Handle new chat notifications from admin
    socket.on('newAdminChatNotification', (notification) => {
        console.log('Received new admin chat notification:', notification);
        
        // Update notification count badge
        const notificationCount = document.getElementById('notificationCount');
        if (notificationCount) {
            const count = parseInt(notificationCount.textContent) || 0;
            notificationCount.textContent = count + 1;
            
            // Add pulse effect
            notificationCount.classList.add('notification-pulse');
            setTimeout(() => {
                notificationCount.classList.remove('notification-pulse');
            }, 1000);
        }
        
        // Format notification for display - make it more concise
        const formattedNotification = {
            id: notification.id,
            is_read: 0,
            name: 'แอดมิน',
            image_url: notification.senderImage || '/uploads/default-user.png',
            content: notification.message,
            title: 'ข้อความใหม่',
            message: notification.message || 'แอดมินส่งข้อความถึงคุณ',
            created_at: notification.timestamp || new Date().toISOString()
        };
        
        // Add notification to cache
        addNotificationToCache(formattedNotification);
        
        // Show notification toast
        showNotificationToast(formattedNotification);
        
        // If on chat page, refresh chat messages
        if (window.location.pathname === '/chat') {
            // Refresh chat messages if a loadMessages function exists
            if (typeof loadMessages === 'function') {
                loadMessages();
            }
        }
    });
    
    // If on chat page, mark chat notifications as read
    if (window.location.pathname === '/chat') {
        // Call API to mark chat notifications as read
        fetch('/chat-notification/mark-all-read', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            }
        })
        .then(response => response.json())
        .then(data => {
            if (data.success) {
                console.log('All chat notifications marked as read');
                
                // Update notification count in UI
                const notificationBadge = document.querySelector('#notificationButton span');
                if (notificationBadge) {
                    // Get current count
                    let currentCount = parseInt(notificationBadge.textContent) || 0;
                    
                    // Subtract the reduced count (but don't go below 0)
                    const newCount = Math.max(0, currentCount - data.reducedCount);
                    notificationBadge.textContent = newCount;
                    
                    // Hide badge if count is 0
                    if (newCount === 0) {
                        notificationBadge.classList.add('hidden');
                    }
                }
                
                // Also update the notification dropdown if it's open
                const chatNotifications = document.querySelectorAll('.chat-notification');
                chatNotifications.forEach(notification => {
                    // Add a "read" class to indicate it's been read
                    notification.classList.add('read-notification');
                    // You could also visually update the notifications
                    notification.style.backgroundColor = '#f9fafb';
                });
            }
        })
        .catch(error => {
            console.error('Error marking chat notifications as read:', error);
        });
    }
    
    // Function to add notification to cache
    function addNotificationToCache(notification) {
        // Check if notification already exists
        const existingIndex = notificationCache.findIndex(item => item.id === notification.id);
        
        if (existingIndex !== -1) {
            // Update existing notification
            notificationCache[existingIndex] = notification;
        } else {
            // Add new notification to the beginning
            notificationCache.unshift(notification);
        }
        
        // Limit cache size (e.g., keep only latest 50)
        if (notificationCache.length > 50) {
            notificationCache = notificationCache.slice(0, 50);
        }
        
        // Save to localStorage
        try {
            localStorage.setItem(`userNotifications_${userId}`, JSON.stringify(notificationCache));
        } catch (error) {
            console.error('Failed to save notifications to localStorage:', error);
        }
    }
    
    // Function to load cached notifications
    function loadCachedNotifications() {
        try {
            const cachedData = localStorage.getItem(`userNotifications_${userId}`);
            if (cachedData) {
                notificationCache = JSON.parse(cachedData);
                
                // Update unread count
                updateUnreadCount();
                
                console.log(`Loaded ${notificationCache.length} notifications from cache`);
            } else {
                console.log('No cached notifications found');
            }
        } catch (error) {
            console.error('Error loading cached notifications:', error);
            notificationCache = [];
        }
    }
    
    // Function to update unread notification count
    function updateUnreadCount() {
        // Count unread notifications
        const unreadCount = notificationCache.filter(item => item.is_read === 0 || !item.is_read).length;
        
        // Update badge
        const notificationCount = document.getElementById('notificationCount');
        if (notificationCount) {
            notificationCount.textContent = unreadCount;
            
            // Add/remove active class based on count
            if (unreadCount > 0) {
                notificationCount.classList.add('notification-pulse');
                setTimeout(() => {
                    notificationCount.classList.remove('notification-pulse');
                }, 1000);
            }
        }
    }
    
    // Function to show notification toast
    function showNotificationToast(notification) {
        // Create toast element if not exists
        let toastContainer = document.getElementById('notification-toast-container');
        if (!toastContainer) {
            toastContainer = document.createElement('div');
            toastContainer.id = 'notification-toast-container';
            toastContainer.style.cssText = `
                position: fixed;
                top: 20px;
                right: 20px;
                z-index: 9999;
                max-width: 90%;
                width: 350px;
            `;
            document.body.appendChild(toastContainer);
        }
        
        // Create toast
        const toast = document.createElement('div');
        toast.className = 'notification-toast';
        toast.style.cssText = `
            background-color: white;
            border-left: 4px solid #6366f1;
            border-radius: 4px;
            box-shadow: 0 4px 8px rgba(0,0,0,0.1);
            margin-bottom: 10px;
            padding: 15px;
            transform: translateX(120%);
            transition: transform 0.3s ease;
            cursor: pointer;
        `;
        
        // Add notification content - simplified version
        toast.innerHTML = `
            <div style="display: flex; align-items: center;">
                <img src="${notification.image_url}" alt="แอดมิน" style="width: 40px; height: 40px; border-radius: 50%; object-fit: cover; margin-right: 10px;">
                <div>
                    <div style="font-weight: bold; color: #4b5563;">${notification.title}</div>
                    <div style="font-size: 0.875rem; color: #6b7280; margin-top: 2px;">${notification.message}</div>
                </div>
            </div>
        `;
        
        // Add to container
        toastContainer.appendChild(toast);
        
        // Animate in
        setTimeout(() => {
            toast.style.transform = 'translateX(0)';
        }, 10);
        
        // Click to go to chat
        toast.addEventListener('click', () => {
            window.location.href = '/chat';
        });
        
        // Automatically remove after 5 seconds
        setTimeout(() => {
            toast.style.transform = 'translateX(120%)';
            toast.style.opacity = '0';
            setTimeout(() => {
                if (toast.parentNode) {
                    toast.parentNode.removeChild(toast);
                }
            }, 300);
        }, 5000);
    }
});
