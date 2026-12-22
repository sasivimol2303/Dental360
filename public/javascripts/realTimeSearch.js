// realTimeSearch.js


document.addEventListener('DOMContentLoaded', function() {
  const searchBox = document.getElementById('search-box');
  const searchButton = document.querySelector('.search-wrapper button');
  const resultsList = document.getElementById('results-list');
  let debounceTimer;

  // Function to display search results
  function displayResults(results, inputType) {
    resultsList.innerHTML = '';
    
    if (results.length === 0) {
      // Show a message when no results are found
      resultsList.innerHTML = `
        <li class="w-full p-4 text-center text-gray-500">
          <p>ไม่พบผลการค้นหา</p>
        </li>
      `;
      return;
    }
    
    const query = searchBox.value.trim();
    const isEnglishOrNumeric = inputType === 'english_numeric' || /^[A-Za-z0-9\s]+$/.test(query);
    
    // Create list items for each result
    results.forEach(result => {
      const listItem = document.createElement('li');
      listItem.className = 'w-full transition duration-300 hover:bg-gray-100 dark:hover:bg-gray-700';
      
      // Highlight matching text in the position field
      let highlightedPosition = result.position;
      
      if (query) {
        if (isEnglishOrNumeric) {
          // For English/numeric, use word boundary highlighting
          try {
            // Escape special regex characters in the query
            const escapedQuery = query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
            
            // Create pattern to match the query as a whole word or at word start
            const pattern = new RegExp(`(${escapedQuery}\\w*)`, 'gi');
            
            // Apply highlighting
            highlightedPosition = result.position.replace(
              pattern,
              '<span class="bg-yellow-200 text-gray-900">$1</span>'
            );
          } catch (e) {
            // Fallback to simple highlighting on error
            console.warn('Error in regex highlighting:', e);
            highlightedPosition = result.position.replace(
              new RegExp(query, 'gi'),
              match => `<span class="bg-yellow-200 text-gray-900">${match}</span>`
            );
          }
        } else {
          // Simple highlighting for Thai text
          highlightedPosition = result.position.replace(
            new RegExp(query, 'gi'),
            match => `<span class="bg-yellow-200 text-gray-900">${match}</span>`
          );
        }
      }
      
      listItem.innerHTML = `
        <a target="_blank" href="${result.link}" 
          class="block p-4 flex flex-col gap-2 text-gray-800 dark:text-gray-100 hover:text-violet-600 dark:hover:text-violet-400 transition">
          <p class="font-semibold text-lg">${highlightedPosition}</p>
          <p class="text-sm text-gray-500 dark:text-gray-400">${result.location}</p>
          <p class="text-xs text-gray-400">ค้นหาแล้ว ${result.searchCount || 0} ครั้ง</p>
        </a>
      `;
      
      resultsList.appendChild(listItem);
    });
    
    // Show the results container
    document.querySelector('.results-container').style.display = 'block';
  }

  // Function to perform search
  async function performSearch(query) {
    try {
      if (!query.trim()) {
        document.querySelector('.results-container').style.display = 'none';
        return;
      }
      
      const response = await fetch(`/api/search?query=${encodeURIComponent(query)}`);
      
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }
      
      const data = await response.json();
      
      if (data.success) {
        // Pass the input type to displayResults
        displayResults(data.results, data.inputType);
      } else {
        console.error('Search failed:', data.message);
        // Show error message in results list
        resultsList.innerHTML = `
          <li class="w-full p-4 text-center text-red-500">
            <p>เกิดข้อผิดพลาดในการค้นหา: ${data.message || 'กรุณาลองอีกครั้ง'}</p>
          </li>
        `;
        document.querySelector('.results-container').style.display = 'block';
      }
    } catch (error) {
      console.error('Error during search:', error);
      // Show error message in results list
      resultsList.innerHTML = `
        <li class="w-full p-4 text-center text-red-500">
          <p>เกิดข้อผิดพลาดในการเชื่อมต่อ: ${error.message}</p>
        </li>
      `;
      document.querySelector('.results-container').style.display = 'block';
    }
  }

  // Event listener for input with debounce
  searchBox.addEventListener('input', function() {
    const query = this.value.trim();
    
    // Clear previous timer
    clearTimeout(debounceTimer);
    
    // Hide results if query is empty
    if (query === '') {
      document.querySelector('.results-container').style.display = 'none';
      return;
    }
    
    // Set a new timer
    debounceTimer = setTimeout(() => {
      performSearch(query);
    }, 300); // 300ms debounce time
  });

  // Event listener for search button
  searchButton.addEventListener('click', function() {
    const query = searchBox.value.trim();
    if (query) {
      performSearch(query);
    }
  });

  // Event listener for Enter key
  searchBox.addEventListener('keydown', function(e) {
    if (e.key === 'Enter') {
      e.preventDefault(); // Prevent form submission
      const query = this.value.trim();
      if (query) {
        performSearch(query);
      }
    }
  });

  // Close results when clicking outside
  document.addEventListener('click', function(e) {
    const resultsContainer = document.querySelector('.results-container');
    if (!searchBox.contains(e.target) && 
        !searchButton.contains(e.target) && 
        !resultsContainer.contains(e.target)) {
      resultsContainer.style.display = 'none';
    }
  });

  // Show results container when focusing on search box
  searchBox.addEventListener('focus', function() {
    const query = this.value.trim();
    if (query) {
      performSearch(query);
    }
  });
});
