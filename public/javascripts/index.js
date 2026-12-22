// // สร้าง element paragraph
// var paragraph = document.createElement("p");

// // กำหนดข้อความใน paragraph
// paragraph.textContent = "ข้อความที่ต้องการแสดง";

// // เพิ่ม paragraph เข้าไปใน body ของเอกสาร
// document.body.appendChild(paragraph);

//หน้าแรกสุด
const viewer = new PhotoSphereViewer.Viewer({
    container: document.querySelector('#viewer'),
    panorama: '/images/img1.jpg',
    useXmpData: false,
    canMove: false, // Disable panning and zooming

    plugins: [
        [PhotoSphereViewer.MarkersPlugin, {
            markers: [
                {
                    id: 'enter_1',
                    position: { yaw: '-30deg', pitch: '0deg' },
                    circle: 20,
                    svg: `
                        <svg width="520" height="654">
                            <circle cx="260" cy="327" r="20" fill="rgba(255,255,0,0.3)" stroke="yellow" stroke-width="2px"/>
                        </svg>
                    `,
                    tooltip: "<div class='alert alert-primary'>เข้าไปด้านใน</div>",
                },
            ],
        }],
    ],
});


