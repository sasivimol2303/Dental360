// checkGmailExist.js
var express = require('express');
var router = express.Router();
const db = require('../db-config');

const checkEmailExist = async (email, provider = null) => {
  try {
    let query = 'SELECT * FROM users WHERE email = ?';
    const params = [email];
    
    // If a specific provider is specified, add that to the query
    if (provider) {
      query += ' AND authProvider = ?';
      params.push(provider);
    }
    
    const [users] = await db.query(query, params);
    return users.length > 0;
  } catch (error) {
    console.error('Error checking email existence:', error);
    return false;
  }
};

module.exports = checkEmailExist;