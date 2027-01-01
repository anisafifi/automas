# Status codes

| Code             | Meaning                          | What to do                       |
| ---------------- | -------------------------------- | -------------------------------- |
| 0                | Success                          |                                  |
| 101              | Invalid Message Length           | Check the text length            |
| 102              | Sender Not Valid                 | Use an approved sender ID        |
| 103              | Authentication Failed            | Check the API key                |
| 104              | Invalid User                     | Contact Automas                  |
| 105              | Invalid MSISDN                   | Check the number                 |
| 106              | Incorrect API Key                | Check the API key                |
| 107              | User Account Suspended           | Contact Automas                  |
| 108              | IP Address Not Allowed           | Allow your server's IP           |
| 109              | API Access Not Allowed           | Ask Automas to enable API access |
| 110              | Do Not Disturb (DND)             | Do not resend                    |
| 111              | Spam Word Detected in Message    | Change the text                  |
| 1000             | Insufficient Balance             | Top up                           |
| 2000, 3000, 4000 | Destination Provider Unavailable | Try later                        |
| 2300             | Destination Route Issue          | Try later                        |
| 2400             | Destination Route Not Permitted  | Contact Automas                  |
| 3300             | System Error                     | Try later                        |

For codes 102–104, 106–109 and 1000, which affect the whole account, remaining batches are not
attempted.
