# Changelog

## Unreleased

## 0.2.4 - 2027-01-02

- Fix: `sendMany` failed with HTTP 500. It now sends each message through the single-send endpoints, so Bangla and long texts work too.
- Fix: a server error page is reported as an HTTP error with unknown delivery, not as Automas status 500.

## 0.2.3 - 2027-01-01

## 0.2.2 - 2027-01-01

## 0.2.1 - 2027-01-01

## 0.2.0 - 2027-01-01

## 0.1.0 - 2027-01-01

- First release: `automas/sms` with single, bulk and dynamic SMS, and balance check.
- `automas` command line tool.
