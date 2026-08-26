const knexLib = require('knex');
const knexfile = require('../knexfile');

const knex = knexLib(knexfile);

function destroy() {
    return knex.destroy();
}

module.exports = {
    knex,
    destroy,
};
