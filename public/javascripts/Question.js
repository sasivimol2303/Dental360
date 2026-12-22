fetch('/adminHome/data')
    .then(response => response.json())
    .then(data => {
        const sheetData = data.values.slice(1); // Skip header row
        const tableBody = document.getElementById('sheet-data');

        // Populate the table
        sheetData.forEach(row => {
            const tr = document.createElement('tr');
            row.forEach(cell => {
                const td = document.createElement('td');
                td.textContent = cell;
                tr.appendChild(td);
            });
            tableBody.appendChild(tr);
        });

        // Process data for Gender Pie Chart
        const genderData = sheetData.reduce((acc, row) => {
            const gender = row[1]; // Assuming gender is in column 2
            if (gender === 'ชาย') acc.male++;
            if (gender === 'หญิง') acc.female++;
            return acc;
        }, { male: 0, female: 0 });

        // Update legend values
        document.getElementById('total-count').textContent = genderData.male + genderData.female;

        // Create Gender Pie Chart
        const ctx = document.getElementById('pieChart').getContext('2d');
        new Chart(ctx, {
            type: 'pie',
            data: {
                labels: ['ชาย', 'หญิง'],
                datasets: [{
                    label: 'เพศ',
                    data: [genderData.male, genderData.female],
                    backgroundColor: ['#36a2eb', '#ff6384'],
                    hoverOffset: 4
                }]
            },
            options: {
                responsive: true,
                plugins: {
                    legend: {
                        position: 'right', // Move legend to the top
                        align: 'center', // Align legend to the left
                        labels: {
                            usePointStyle: true,
                            padding: 20
                        }
                    }
                }
            }
        });


        // Process data for Age Pie Chart
        const ageData = sheetData.reduce((acc, row) => {
            const age = parseInt(row[2], 10); // Assuming age is in column 3
            if (isNaN(age)) return acc; // Skip invalid age values
            if (age >= 0 && age <= 18) acc['0-18']++;
            if (age >= 19 && age <= 30) acc['19-30']++;
            if (age >= 31 && age <= 40) acc['31-40']++;
            if (age >= 41 && age <= 50) acc['41-50']++;
            if (age >= 51) acc['51+']++;
            return acc;
        }, { '0-18': 0, '19-30': 0, '31-40': 0, '41-50': 0, '51+': 0 });

        // Update Age chart data
        document.getElementById('total-count-age').textContent = sheetData.length;

        // Create Age Pie Chart
        const ctxAge = document.getElementById('pieChartAge').getContext('2d');
        new Chart(ctxAge, {
            type: 'pie',
            data: {
                labels: ['0-18', '19-30', '31-40', '41-50', '51+'],
                datasets: [{
                    label: 'อายุ',
                    data: [ageData['0-18'], ageData['19-30'], ageData['31-40'], ageData['41-50'], ageData['51+']],
                    backgroundColor: ['#FF9F40', '#FFCD56', '#FF6384', '#36a2eb', '#4BC0C0'],
                    hoverOffset: 4
                }]
            },
            options: {
                responsive: true,
                plugins: {
                    legend: {
                        position: 'right',
                        align: 'center', // Align legend to the left
                        labels: {
                            usePointStyle: true,
                            padding: 20
                        }
                    }
                }
            }
        });

        // Process data for Education Level Pie Chart
        const educationData = sheetData.reduce((acc, row) => {
            const education = row[3]; // Assuming education level is in column 4
            if (education === 'ประถม') acc.primary++;
            if (education === 'มัธยม') acc.secondary++;
            if (education === 'ปริญญาตรี') acc.bachelor++;
            if (education === 'ปริญญาโท') acc.master++;
            if (education === 'ปริญญาเอก') acc.phd++;
            return acc;
        }, { primary: 0, secondary: 0, bachelor: 0, master: 0, phd: 0 });

        // Update Education Level chart data
        document.getElementById('total-count-education').textContent = sheetData.length;

        // Create Education Level Pie Chart
        const ctxEducation = document.getElementById('pieChartEducation').getContext('2d');
        new Chart(ctxEducation, {
            type: 'pie',
            data: {
                labels: ['ประถม', 'มัธยม', 'ปริญญาตรี', 'ปริญญาโท', 'ปริญญาเอก'],
                datasets: [{
                    label: 'ระดับการศึกษาสูงสุด',
                    data: [educationData.primary, educationData.secondary, educationData.bachelor, educationData.master, educationData.phd],
                    backgroundColor: ['#FF6384', '#36a2eb', '#FFCD56', '#FF9F40', '#4BC0C0'],
                    hoverOffset: 4
                }]
            },
            options: {
                responsive: true,
                plugins: {
                    legend: {
                        position: 'right',
                        align: 'center', // Align legend to the left
                        labels: {
                            usePointStyle: true,
                            padding: 20
                        }
                    }
                }
            }
        });

        // Process data for Occupation Pie Chart
        const occupationData = sheetData.reduce((acc, row) => {
            const occupation = row[4]; // Assuming occupation is in column 5

            // Add new categories here
            if (occupation === 'นักเรียน/นักศึกษา') acc.student++;
            if (occupation === 'ลูกจ้างทำงานบริษัท') acc.employee++;
            if (occupation === 'ผู้ประกอบการ/เจ้าของธุรกิจ') acc.businessOwner++;
            if (occupation === 'ค้าขายรายย่อย/อาชีพอิสระ') acc.smallBusiness++;
            if (occupation === 'แม่บ้าน/พ่อบ้าน/เกษียณ') acc.housewife++;
            if (occupation === 'เกษตรกร/ประมง') acc.farmer++;
            if (occupation === 'ว่างงาน') acc.unemployed++;
            if (occupation === 'อื่นๆ') acc.others++;

            return acc;
        }, {
            student: 0,
            employee: 0,
            businessOwner: 0,
            smallBusiness: 0,
            housewife: 0,
            farmer: 0,
            unemployed: 0,
            others: 0
        });

        console.log("Occupation Data:", occupationData); // Debugging line

        document.getElementById('total-count-occupation').textContent = sheetData.length;

        const ctxOccupation = document.getElementById('pieChartOccupation').getContext('2d');
        new Chart(ctxOccupation, {
            type: 'pie',
            data: {
                labels: [
                    'นักเรียน/นักศึกษา',
                    'ลูกจ้างทำงานบริษัท',
                    'ผู้ประกอบการ/เจ้าของธุรกิจ',
                    'ค้าขายรายย่อย/อาชีพอิสระ',
                    'แม่บ้าน/พ่อบ้าน/เกษียณ',
                    'เกษตรกร/ประมง',
                    'ว่างงาน',
                    'อื่นๆ'
                ],
                datasets: [{
                    label: 'อาชีพ',
                    data: [
                        occupationData.student,
                        occupationData.employee,
                        occupationData.businessOwner,
                        occupationData.smallBusiness,
                        occupationData.housewife,
                        occupationData.farmer,
                        occupationData.unemployed,
                        occupationData.others
                    ],
                    backgroundColor: ['#FF9F40', '#FFCD56', '#FF6384', '#36a2eb', '#4BC0C0', '#FF6F61', '#FFD700', '#8A2BE2'],
                    hoverOffset: 4
                }]
            },
            options: {
                responsive: true,
                plugins: {
                    legend: {
                        position: 'right',
                        align: 'center', // Align legend to the left
                        labels: {
                            usePointStyle: true,
                            padding: 20
                        }
                    }
                }
            }
        });



        // Process data for Current Address Pie Chart (Assuming "current address" is in column 5)
        const addressData = sheetData.reduce((acc, row) => {
            const address = row[5]; // Assuming address is in column 6 (index 5)
            if (address) acc[address] = (acc[address] || 0) + 1;
            return acc;
        }, {});

        document.getElementById('total-count-address').textContent = sheetData.length;

        const ctxAddress = document.getElementById('pieChartAddress').getContext('2d');
        new Chart(ctxAddress, {
            type: 'pie',
            data: {
                labels: Object.keys(addressData),
                datasets: [{
                    label: 'ที่อยู่ปัจจุบัน',
                    data: Object.values(addressData),
                    backgroundColor: ['#36a2eb', '#ff6384', '#ff9f40', '#4bc0c0'], // Customize colors as needed
                    hoverOffset: 4
                }]
            },
            options: {
                responsive: true,
                plugins: {
                    legend: {
                        position: 'right',
                        align: 'center', // Align legend to the left
                        labels: {
                            usePointStyle: true,
                            padding: 20
                        }
                    }
                }
            }
        });



        // Process data for "จำนวนครั้งที่เคยมารับบริการ" (Visits Count)
        const visitData = sheetData.reduce((acc, row) => {
            const visitsCount = row[6]; // Assuming visits count is in column 5 (index 4)

            // Check if the visitsCount value is valid
            if (visitsCount === 'ครั้งแรก') acc.firstVisit++;
            else if (visitsCount === 'มารับบริการไม่เกิน 5 ครั้งใน 1 ปี') acc.lessThanOrEqual5Visits++;
            else if (visitsCount === 'มารับบริการเกิน 5 ครั้งใน 1 ปี') acc.moreThan5Visits++;

            return acc;
        }, { firstVisit: 0, lessThanOrEqual5Visits: 0, moreThan5Visits: 0 });

        // Update the total count of visits
        document.getElementById('total-count-visits').textContent = sheetData.length;

        // Create the Visits Pie Chart
        const ctxVisits = document.getElementById('pieChartVisits').getContext('2d');
        new Chart(ctxVisits, {
            type: 'pie',
            data: {
                labels: ['ครั้งแรก', 'มารับบริการไม่เกิน 5 ครั้งใน 1 ปี', 'มารับบริการเกิน 5 ครั้งใน 1 ปี'],
                datasets: [{
                    label: 'จำนวนครั้งที่เคยมารับบริการ',
                    data: [visitData.firstVisit, visitData.lessThanOrEqual5Visits, visitData.moreThan5Visits],
                    backgroundColor: ['#36a2eb', '#FF9F40', '#FF6384'], // Customize colors as needed
                    hoverOffset: 4
                }]
            },
            options: {
                responsive: true,
                plugins: {
                    legend: {
                        position: 'right', // Move legend to the top
                        align: 'center', // Align legend to the left
                        labels: {
                            usePointStyle: true,
                            padding: 20
                        }
                    }
                }
            }
        });


        // Process data for Waiting Time (Dental Services)
        const waitingTimeData = sheetData.reduce((acc, row) => {
            const waitingTime = row[7]; // Assuming waiting time is in column 8 (index 7)
            if (waitingTime === '5-10 นาที') acc['5-10']++;
            if (waitingTime === '10-15 นาที') acc['10-15']++;
            if (waitingTime === '15-20 นาที') acc['15-20']++;
            if (waitingTime === '20-25 นาที') acc['20-25']++;
            if (waitingTime === '25-30 นาที') acc['25-30']++;
            if (waitingTime === 'มากกว่า 30 นาที') acc['moreThan30']++;
            return acc;
        }, { '5-10': 0, '10-15': 0, '15-20': 0, '20-25': 0, '25-30': 0, 'moreThan30': 0 });

        // Update the total count of waiting times
        document.getElementById('total-count-waiting-time').textContent = sheetData.length;

        // Create the Waiting Time Pie Chart
        const ctxWaitingTime = document.getElementById('pieChartWaitingTime').getContext('2d');
        new Chart(ctxWaitingTime, {
            type: 'pie',
            data: {
                labels: ['5-10 นาที', '10-15 นาที', '15-20 นาที', '20-25 นาที', '25-30 นาที', 'มากกว่า 30 นาที'],
                datasets: [{
                    label: 'ระยะเวลาการรอรับบริการทางทันตกรรม',
                    data: [
                        waitingTimeData['5-10'], 
                        waitingTimeData['10-15'], 
                        waitingTimeData['15-20'], 
                        waitingTimeData['20-25'], 
                        waitingTimeData['25-30'], 
                        waitingTimeData['moreThan30']
                    ],
                    backgroundColor: ['#36a2eb', '#FF9F40', '#FF6384', '#FFCD56', '#4BC0C0', '#FF6F61'],
                    hoverOffset: 4
                }]
            },
            options: {
                responsive: true,
                plugins: {
                    legend: {
                        position: 'right', 
                        align: 'center',
                        labels: {
                            usePointStyle: true,
                            padding: 20
                        }
                    }
                }
            }
        });

        // Process data for Patient Rights (Types of benefits)
        const patientRightsData = sheetData.reduce((acc, row) => {
            const patientRights = row[8]; // Assuming patient rights are in column 9 (index 8)
            if (patientRights === 'สวัสดิการว่ายตรง') acc.swdDirect++;
            if (patientRights === 'บัตรทองในเขต') acc.goldCardIn++;
            if (patientRights === 'บัตรทองนอกเขต') acc.goldCardOut++;
            if (patientRights === 'องค์กรบริหารส่วนท้องถื่น (อบท.)') acc.localAdminOrg++;
            if (patientRights === 'ประกันสังคม') acc.socialInsurance++;
            if (patientRights === 'รัฐวิสาหกิจ') acc.stateEnterprise++;
            if (patientRights === 'ชำระเงินเอง') acc.payOwn++;
            return acc;
        }, {
            swdDirect: 0, goldCardIn: 0, goldCardOut: 0, localAdminOrg: 0, 
            socialInsurance: 0, stateEnterprise: 0, payOwn: 0
        });

        // Update the total count of patient rights
        document.getElementById('total-count-patient-rights').textContent = sheetData.length;

        // Create the Patient Rights Pie Chart
        const ctxPatientRights = document.getElementById('pieChartPatientRights').getContext('2d');
        new Chart(ctxPatientRights, {
            type: 'pie',
            data: {
                labels: [
                    'สวัสดิการว่ายตรง', 'บัตรทองในเขต', 'บัตรทองนอกเขต', 
                    'องค์กรบริหารส่วนท้องถื่น (อบท.)', 'ประกันสังคม', 
                    'รัฐวิสาหกิจ', 'ชำระเงินเอง'
                ],
                datasets: [{
                    label: 'สิทธิผู้ป่วย',
                    data: [
                        patientRightsData.swdDirect, 
                        patientRightsData.goldCardIn, 
                        patientRightsData.goldCardOut, 
                        patientRightsData.localAdminOrg, 
                        patientRightsData.socialInsurance, 
                        patientRightsData.stateEnterprise, 
                        patientRightsData.payOwn
                    ],
                    backgroundColor: ['#36a2eb', '#FF9F40', '#FF6384', '#FFCD56', '#4BC0C0', '#FF6F61', '#FF9F60'],
                    hoverOffset: 4
                }]
            },
            options: {
                responsive: true,
                plugins: {
                    legend: {
                        position: 'right', 
                        align: 'center',
                        labels: {
                            usePointStyle: true,
                            padding: 20
                        }
                    }
                }
            }
        });

        // Process data for Clinic Treatment Pie Chart
        const clinicData = sheetData.reduce((acc, row) => {
            const clinic = row[9]; // Assuming clinic data is in column 10 (index 9)
            
            // Add the clinic types and increment the counts
            if (clinic === 'คลินิกทันตกรรมผู้ป่วยนอก') acc.outpatient++;
            if (clinic === 'คลินิกทันตรังสี') acc.radiology++;
            if (clinic === 'คลินิกทันตกรรมรวม 1-2') acc.dentalOneTwo++;
            if (clinic === 'คลินิกปริทันตวิทยา') acc.periodontology++;
            if (clinic === 'คลินิกทันตกรรมบูรณะ') acc.reconstruction++;
            if (clinic === 'คลินิกทันตกรรมสำหรับเด็ก') acc.pediatricDentistry++;
            if (clinic === 'คลินิกทันตกรรมจัดฟัน') acc.orthodontics++;
            if (clinic === 'คลินิกความเจ็บปวดฯ') acc.painManagement++;
            if (clinic === 'คลินิกศัลยศาสตร์ช่องปากฯ') acc.oralSurgery++;
            if (clinic === 'คลินิกทันตกรรมประดิษฐ์') acc.prosthetics++;
            if (clinic === 'คลินิกทันตกรรมพิเศษ') acc.specializedDentistry++;
            if (clinic === 'ผู้ป่วยใน') acc.inpatient++;
            if (clinic === 'อื่นๆ') acc.others++;

            return acc;
        }, {
            outpatient: 0,
            radiology: 0,
            dentalOneTwo: 0,
            periodontology: 0,
            reconstruction: 0,
            pediatricDentistry: 0,
            orthodontics: 0,
            painManagement: 0,
            oralSurgery: 0,
            prosthetics: 0,
            specializedDentistry: 0,
            inpatient: 0,
            others: 0
        });

        // Update the total count of clinic data
        document.getElementById('total-count-clinic').textContent = sheetData.length;

        // Create Clinic Treatment Pie Chart
        const ctxClinics = document.getElementById('pieChartClinics').getContext('2d');
        new Chart(ctxClinics, {
            type: 'pie',
            data: {
                labels: [
                    'คลินิกทันตกรรมผู้ป่วยนอก', 
                    'คลินิกทันตรังสี',
                    'คลินิกทันตกรรมรวม 1-2',
                    'คลินิกปริทันตวิทยา',
                    'คลินิกทันตกรรมบูรณะ',
                    'คลินิกทันตกรรมสำหรับเด็ก',
                    'คลินิกทันตกรรมจัดฟัน',
                    'คลินิกความเจ็บปวดฯ',
                    'คลินิกศัลยศาสตร์ช่องปากฯ',
                    'คลินิกทันตกรรมประดิษฐ์',
                    'คลินิกทันตกรรมพิเศษ',
                    'ผู้ป่วยใน',
                    'อื่นๆ'
                ],
                datasets: [{
                    label: 'คลินิกที่ท่านทำการรักษา',
                    data: [
                        clinicData.outpatient,
                        clinicData.radiology,
                        clinicData.dentalOneTwo,
                        clinicData.periodontology,
                        clinicData.reconstruction,
                        clinicData.pediatricDentistry,
                        clinicData.orthodontics,
                        clinicData.painManagement,
                        clinicData.oralSurgery,
                        clinicData.prosthetics,
                        clinicData.specializedDentistry,
                        clinicData.inpatient,
                        clinicData.others
                    ],
                    backgroundColor: [
                        '#FF6384', '#36a2eb', '#FFCD56', '#FF9F40', '#4BC0C0', '#FF6F61', '#FFD700', '#8A2BE2', 
                        '#FF69B4', '#D2691E', '#20B2AA', '#8A2BE2', '#7FFF00'
                    ],
                    hoverOffset: 4
                }]
            },
            options: {
                responsive: true,
                plugins: {
                    legend: {
                        position: 'right', // Move legend to the top
                        align: 'center', // Align legend to the left
                        labels: {
                            usePointStyle: true,
                            padding: 20,
                            font: {
                                size: 10 // Set font size to a smaller value
                            }
                        }
                    }
                }
            }
        });

        // Process data for Source of Service Information Pie Chart
        const serviceData = sheetData.reduce((acc, row) => {
            const source = row[10]; // Assuming service source data is in column 11 (index 10)
            
            // Add the source types and increment the counts
            if (source === 'มีคนแนะนำ') acc.recommended++;
            if (source === 'สื่อโซเชียล') acc.socialMedia++;
            if (source === 'รายการวิทยุ') acc.radio++;

            return acc;
        }, {
            recommended: 0,
            socialMedia: 0,
            radio: 0
        });

        // Update the total count of service information data
        const totalResponses = sheetData.length;
        document.getElementById('total-count-patient-rights3').textContent = totalResponses;

        // Create Source of Service Information Pie Chart
        const ctxService = document.getElementById('pieChartPatientRights2').getContext('2d');
        new Chart(ctxService, {
            type: 'pie',
            data: {
                labels: ['มีคนแนะนำ', 'สื่อโซเชียล', 'รายการวิทยุ'],
                datasets: [{
                    label: 'แหล่งข้อมูลการให้บริการ',
                    data: [serviceData.recommended, serviceData.socialMedia, serviceData.radio],
                    backgroundColor: ['#FF6384', '#36a2eb', '#FFCD56'],
                    hoverOffset: 4
                }]
            },
            options: {
                responsive: true,
                plugins: {
                    legend: {
                        position: 'right', // Position of the legend
                        align: 'center', // Align the legend in the center
                        labels: {
                            usePointStyle: true,
                            padding: 20
                        }
                    }
                }
            }
        });

        // Process data for the clinics Pie Chart
        const clinicData2 = sheetData.reduce((acc, row) => {
            const clinic = row[11]; // Assuming clinic data is in column 10 (index 9)
            
            // Add the clinic types and increment the counts
            if (clinic === 'รพ.ศรีนครินทร์') acc.srinakharin++;
            if (clinic === 'คลินิกเอกชน/รพ.เอกชน') acc.privateClinic++;
            if (clinic === 'รพ.สต. / รพ.อำเภอ / รพ.จังหวัด') acc.communityHospital++;
            if (clinic === 'รพ.คณะทันตแพทยศาสตร์อื่น') acc.facultyHospital++;
            
            return acc;
        }, {
            srinakharin: 0,
            privateClinic: 0,
            communityHospital: 0,
            facultyHospital: 0
        });

        // Update the total count of clinic data
        const totalResponses2 = sheetData.length;
        document.getElementById('total-count-clinic1').textContent = totalResponses2;

        // Create Clinics Pie Chart
        const ctxClinics2 = document.getElementById('pieChartClinics2').getContext('2d');
        new Chart(ctxClinics2, {
            type: 'pie',
            data: {
                labels: ['รพ.ศรีนครินทร์', 'คลินิกเอกชน/รพ.เอกชน', 'รพ.สต. / รพ.อำเภอ / รพ.จังหวัด', 'รพ.คณะทันตแพทยศาสตร์อื่น'],
                datasets: [{
                    label: 'แหล่งข้อมูลการรักษาทันตกรรม',
                    data: [clinicData2.srinakharin, clinicData2.privateClinic, clinicData2.communityHospital, clinicData2.facultyHospital],
                    backgroundColor: ['#FF6384', '#36a2eb', '#FFCD56', '#4BC0C0'],
                    hoverOffset: 4
                }]
            },
            options: {
                responsive: true,
                plugins: {
                    legend: {
                        position: 'right', // Position of the legend
                        align: 'center', // Align the legend in the center
                        labels: {
                            usePointStyle: true,
                            padding: 20
                        }
                    }
                }
            }
        });



    })
    .catch(error => console.error('Error:', error));