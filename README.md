# message in a bottle

you write a letter, it goes into a bottle and falls into the sea. nobody reads it.

https://messageinabottle.noseydewdrop.com

![the sea at sunset](img/share.jpg)

## what is here

one static page, a pixel sea drawn on a canvas. plain javascript, no dependencies, no build tools. turkish and english.

## why

some things only need to be written, not answered.

## why there is no server

the page promises that nobody reads the letter. a database would make that a matter of trust, so there isn't one. the
letter lives in a variable and is gone when the bottle sinks. the content security policy has `connect-src 'none'` and
`form-action 'none'`, so the browser itself blocks requests from the page.

## how it works

- `js/sea.js` paints the sky, the waves and the sea floor once for each of four hours, `js/world.js` moves the rest 20
  times a second
- `js/bottle.js` draws every bottle at its own size and angle, there are no image files
- `js/food.js` click the water, the fish come and eat
- `js/count.js` holds the number of bottles. it isn't real, a github action adds 10 to 30 every day

## run it

open `index.html`. the tests need node and chrome.

```
npm test
```

made by [noseydewdrop](https://noseydewdrop.com)
