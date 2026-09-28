# FeedFilter

A lightweight Chrome extension for analyzing your Instagram follower and
following lists.

FeedFilter scans your followers and following, compares both lists
locally, and shows who follows you back, who does not, and mutual
connections.

## Features

-   Follower and following analysis
-   Mutual follower count
-   Not-following-back detection
-   Follower-to-following ratio
-   Search by username or name
-   Filters for follow-back status
-   Modern dark-mode dashboard
-   No profile pictures required
-   Uses your existing Instagram browser session

## Tech Stack

-   JavaScript
-   HTML
-   CSS
-   Chrome Extension Manifest V3
-   Instagram web endpoints

## Installation

1.  Download or clone this repository.
2.  Open `chrome://extensions` in Chrome.
3.  Enable **Developer mode**.
4.  Select **Load unpacked**.
5.  Choose the FeedFilter project folder.
6.  Open Instagram and make sure you are logged in.
7.  Click the FeedFilter extension.

## Usage

FeedFilter uses the active Instagram browser session to retrieve
follower and following data. The extension compares the two lists
locally and displays the results in the dashboard.

No Instagram password is required by FeedFilter.

## Project Structure

``` text
FeedFilter/
├── manifest.json
├── dashboard.html
├── js/
│   ├── background.js
│   └── dashboard.js
└── img/
    ├── feedfilter-logo.png
    ├── icon16.png
    ├── icon48.png
    └── icon128.png
```

## Notes

FeedFilter relies on Instagram's internal web endpoints, which may
change without notice. Changes to Instagram's web application can
therefore affect functionality.

Use the extension responsibly and avoid repeated scans if Instagram
begins returning rate-limit responses such as HTTP 429.

## Disclaimer

FeedFilter is an independent, unofficial browser extension and is not
affiliated with, endorsed by, or sponsored by Instagram or Meta.
