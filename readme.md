# Petty Cash Book

Basic Programming Final Project (Chapter 9) - Politeknik Negeri Semarang

## Group Members
| Name | Student ID |
|------|------------|
| Dayyana Shaima Gazala | 4.41.25.9.04 |
| Nufazza Hygiea Denta Shaula | 4.41.25.9.11 |

## Theme
Theme 1: Petty Cash Book

## Features
- Form for cash receipts and cash payments
- Accounts loaded from `data.json` with the Fetch API
- Transaction table with an automatic running balance and totals
- Validation with accounting logic: positive whole amounts, no future dates, account must match the transaction type, and a payment cannot exceed the cash balance
- Rupiah format and responsive layout

## How to Run
1. Copy this folder into `htdocs` (XAMPP) or `www` (Laragon).
2. Start Apache.
3. Open `http://localhost/final_project_groupname/`

Do not open `index.html` by double-clicking it (Fetch fails because the address starts with `file://`).