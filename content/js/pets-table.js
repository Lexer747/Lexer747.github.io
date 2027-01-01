const petsTable = document.getElementById('pets-table');
const pets = [...petsTable.querySelectorAll('.pets-row')];
const petsBody = pets[0].parentElement;

// Pets where even the year isn't known have a huge number for the date
const undated = (pet) => Number(pet.dataset.date) > 1e12;

// Only some pets have a KC or an XP, the rest are hidden when sorting by it
const missing = (pet, key) => pet.dataset[key] === '';

function sortPets(header, descending) {
    const key = header.dataset.sort;
    const compare = key === 'name'
        ? (a, b) => a.dataset.name.localeCompare(b.dataset.name)
        : (a, b) => Number(a.dataset[key]) - Number(b.dataset[key]);

    petsTable.querySelectorAll('[aria-sort]').forEach((other) => other.removeAttribute('aria-sort'));
    header.setAttribute('aria-sort', descending ? 'descending' : 'ascending');
    pets.sort((a, b) => {
        if (key === 'date' && undated(a) !== undated(b)) {
            // Always at the end
            return undated(a) ? 1 : -1;
        }
        return descending ? compare(b, a) : compare(a, b);
    });
    pets.forEach((pet) => { pet.hidden = missing(pet, key); });
    petsBody.append(...pets);
}

petsTable.querySelectorAll('[data-sort]').forEach((header) => {
    header.addEventListener('click', () => {
        sortPets(header, header.getAttribute('aria-sort') === 'ascending');
    });
});

// The page is built with the oldest first
sortPets(petsTable.querySelector('[data-sort="date"]'), true);
