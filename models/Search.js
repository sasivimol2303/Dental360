// Search.js


const db = require('../routes/db-config');

class Search {
  constructor({ id, position, location, link, searchCount }) {
    this.id = id;
    this.position = position;
    this.location = location;
    this.link = link;
    this.searchCount = searchCount || 0;
  }

  async save() {
    try {
      const insertSearchQuery = 'INSERT INTO searchlocation (position, location, link, searchCount) VALUES (?, ?, ?, ?)';
      await db.query(insertSearchQuery, [this.position, this.location, this.link, this.searchCount || 0]);
    } catch (error) {
      throw new Error('Failed to save search data: ' + error.message);
    }
  }

  static async getAll() {
    try {
      // Fetch all records, including the link
      const result = await db.query('SELECT * FROM searchlocation WHERE deletedAt IS NULL');
      return result[0];
    } catch (error) {
      throw new Error('Failed to fetch search data: ' + error.message);
    }
  }

  static async getById(id) {
    try {
      const result = await db.query('SELECT * FROM searchlocation WHERE id = ? AND deletedAt IS NULL', [id]);
      if (result[0].length === 0) {
        throw new Error('Search data not found');
      }
      const { id: searchId, position, location, link, searchCount } = result[0][0];
      return new Search({ id: searchId, position, location, link, searchCount });
    } catch (error) {
      throw new Error('Failed to fetch search data by ID: ' + error.message);
    }
  }

  static async update(id, { position, location, link }) {
    try {
        // ตรวจสอบการอัพเดตข้อมูลทั้งหมด รวมถึง link
        await db.query('UPDATE searchlocation SET position = ?, location = ?, link = ? WHERE id = ? AND deletedAt IS NULL', [position, location, link, id]);
    } catch (error) {
        throw new Error('Failed to update search data: ' + error.message);
    }
}



  // Soft delete method to mark a record as deleted
  static async softDelete(id) {
    try {
      // Set the 'deletedAt' timestamp to mark the record as deleted
      const deleteQuery = 'UPDATE searchlocation SET deletedAt = NOW() WHERE id = ?';
      await db.query(deleteQuery, [id]);
    } catch (error) {
      throw new Error('Failed to soft delete search data: ' + error.message);
    }
  }

  static async search(query) {
    try {
      // Normalize the query by trimming
      const originalQuery = query.trim();
      const normalizedQuery = originalQuery.toLowerCase();
      
      // Check if the query contains only English letters and/or numbers
      const isEnglishOrNumeric = /^[A-Za-z0-9\s]+$/.test(originalQuery);
      
      let searchQuery;
      let params = [];
      
      if (isEnglishOrNumeric) {
        // For English/numeric queries - use exact matching to avoid irrelevant results
        console.log('Using precise English/numeric search for:', originalQuery);
        
        // For English or numeric input, we want exact word matching (not substring)
        // We'll search for exact matches, word boundaries, or starts with
        searchQuery = `
          SELECT * FROM searchlocation 
          WHERE (
            LOWER(position) = ? OR
            LOWER(position) LIKE ? OR 
            LOWER(position) LIKE ? OR
            LOWER(location) = ? OR
            LOWER(location) LIKE ? OR
            LOWER(location) LIKE ?
          )
          AND deletedAt IS NULL
          ORDER BY 
            CASE 
              WHEN LOWER(position) = ? THEN 1
              WHEN LOWER(position) LIKE ? THEN 2
              WHEN LOWER(position) LIKE ? THEN 3
              WHEN LOWER(location) = ? THEN 4
              WHEN LOWER(location) LIKE ? THEN 5
              WHEN LOWER(location) LIKE ? THEN 6
              ELSE 7
            END
          LIMIT 10
        `;
        
        // Prepare search parameters for precise matching
        params = [
          normalizedQuery,           // position exact match
          `${normalizedQuery} %`,    // position word match (followed by space)
          `${normalizedQuery}%`,     // position starts with
          normalizedQuery,           // location exact match
          `${normalizedQuery} %`,    // location word match (followed by space)
          `${normalizedQuery}%`,     // location starts with
          
          // Same parameters for ORDER BY clause
          normalizedQuery,           // position exact match
          `${normalizedQuery} %`,    // position word match (followed by space)
          `${normalizedQuery}%`,     // position starts with
          normalizedQuery,           // location exact match
          `${normalizedQuery} %`,    // location word match (followed by space)
          `${normalizedQuery}%`,     // location starts with
        ];
      } else {
        // For Thai or mixed queries - use the broader matching approach
        console.log('Using broader search for Thai or mixed text:', originalQuery);
        
        searchQuery = `
          SELECT * FROM searchlocation 
          WHERE (
            LOWER(position) LIKE ? OR 
            LOWER(location) LIKE ? OR 
            LOWER(link) LIKE ?
          )
          AND deletedAt IS NULL
          ORDER BY 
            CASE 
              WHEN LOWER(position) = ? THEN 1
              WHEN LOWER(position) LIKE ? THEN 2
              WHEN LOWER(position) LIKE ? THEN 3
              ELSE 4
            END
          LIMIT 10
        `;
        
        const exactMatch = normalizedQuery;
        const startsWith = `${normalizedQuery}%`;
        const contains = `%${normalizedQuery}%`;
        
        params = [
          contains,     // position LIKE %query%
          contains,     // location LIKE %query%
          contains,     // link LIKE %query%
          exactMatch,   // exact match for ORDER BY
          startsWith,   // starts with for ORDER BY
          contains      // contains for ORDER BY
        ];
      }
      
      // Execute the search
      const [results] = await db.query(searchQuery, params);
      
      console.log(`Found ${results.length} search results for query: "${originalQuery}"`);
      
      // For debugging
      if (results.length > 0) {
        console.log('First result position:', results[0].position);
      }
      
      // After getting results, increment search count for matched positions
      if (results.length > 0) {
        for (const result of results) {
          if (result.position.toLowerCase().includes(normalizedQuery)) {
            await this.incrementSearchCount(result.position);
          }
        }
      }

      return results;
    } catch (error) {
      console.error('Search error:', error);
      throw new Error('Failed to search data: ' + error.message);
    }
  }

  static async incrementSearchCount(position) {
    try {
      await db.query(
        'UPDATE searchlocation SET searchCount = COALESCE(searchCount, 0) + 1 WHERE position = ? AND deletedAt IS NULL',
        [position]
      );
    } catch (error) {
      console.error('Failed to increment search count:', error);
    }
  }

  static async getTopSearched(limit = 6) {
    try {
      const [results] = await db.query(
        'SELECT position, location, searchCount, link FROM searchlocation WHERE deletedAt IS NULL ORDER BY searchCount DESC LIMIT ?',
        [limit]
      );
      return results;
    } catch (error) {
      console.error('Failed to get top searched locations:', error);
      return [];
    }
  }
}

module.exports = Search;