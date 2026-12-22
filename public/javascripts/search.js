document.addEventListener("DOMContentLoaded", () => {
  const searchInput = document.getElementById("search-box");
  const resultsContainer = document.getElementById("results-list");


  searchInput.addEventListener("input", async (e) => {
    const query = e.target.value.trim();


    // Clear results when search box is empty
    if (query.length === 0) {
      resultsContainer.innerHTML = "";
      return;
    }


    if (query.length > 0) {
      try {
        // Fetch results from server
        const res = await fetch(`/map1?query=${encodeURIComponent(query)}`);
        const data = await res.text();


        // Parse the response HTML
        const parser = new DOMParser();
        const doc = parser.parseFromString(data, "text/html");
        const fetchedResults = doc.getElementById("results-list");
       
        if (fetchedResults && fetchedResults.children.length > 0) {
          // First, check for exact first-letter matches
          const firstLetterMatches = Array.from(fetchedResults.children)
            .filter(item => {
              const positionElement = item.querySelector("p.font-semibold");
              if (!positionElement) return false;
             
              const positionText = positionElement.textContent.trim().toLowerCase();
              return positionText.startsWith(query.toLowerCase());
            });
         
          // Then, check for similar term matches (contains the query)
          const similarMatches = Array.from(fetchedResults.children)
            .filter(item => {
              const positionElement = item.querySelector("p.font-semibold");
              if (!positionElement) return false;
             
              const positionText = positionElement.textContent.trim().toLowerCase();
              // Include if it contains the query but isn't already a first-letter match
              return positionText.includes(query.toLowerCase()) &&
                     !positionText.startsWith(query.toLowerCase());
            });
         
          // Combine matches: first-letter matches first, then similar matches
          const combinedMatches = [...firstLetterMatches, ...similarMatches];
         
          if (combinedMatches.length > 0) {
            // Display combined results
            resultsContainer.innerHTML = combinedMatches.map(item => item.outerHTML).join("");
          } else {
            // No matches found
            resultsContainer.innerHTML = `
              <li class="w-full p-4 text-center text-gray-500">
                ไม่พบผลการค้นหาสำหรับ "${query}"
              </li>
            `;
          }
        } else {
          // No results returned from server
          resultsContainer.innerHTML = `
            <li class="w-full p-4 text-center text-gray-500">
              ไม่พบผลการค้นหาสำหรับ "${query}"
            </li>
          `;
        }
      } catch (err) {
        console.error("Error fetching search results:", err);
        resultsContainer.innerHTML = `
          <li class="w-full p-4 text-center text-gray-500">
            เกิดข้อผิดพลาดในการค้นหา กรุณาลองอีกครั้ง
          </li>
        `;
      }
    }
  });


  // Optional: Add event listener for search form submission to prevent page reload
  const searchForm = searchInput.closest("form");
  if (searchForm) {
    searchForm.addEventListener("submit", (e) => {
      e.preventDefault();
    });
  }
});

