## Contributing to @techbana/device-type-capture

If you have a question about @techbana/device-type-capture (not a bug report) please post it to techbana@gmail.com

### Reporting bugs

- Before opening a new issue, look for existing [issues](https://github.com/manishekhawat/device-type-capture/issues) to avoid duplication. If the issue does not yet exist, [create one](https://github.com/manishekhawat/device-type-capture/issues/new).
  - Please post any relevant code samples, preferably a standalone script that
    reproduces your issue. Do **not** describe your issue in prose. **Show your code.**
  - If the bug involves an error, please post the stack trace.
  - Please post the version of @techbana/device-type-capture that you're using.
  - Please write bug reports in JavaScript (ES5, ES6, etc) / TypeScript that runs in Node.js and browser, **not** CoffeeScript, JSX, etc.

### Requesting new features

- Before opening a new issue, look for existing [issues](https://github.com/manishekhawat/device-type-capture/issues) to avoid duplication. If the issue does not yet exist, [create one](https://github.com/manishekhawat/device-type-capture/issues/new).
- Please describe a use case for it
- Please include test cases if possible

### Fixing bugs / Adding features

- Before starting to write code, look for existing [issues](https://github.com/manishekhawat/device-type-capture/issues). That way you avoid working on something that might not be of interest or that has been addressed already in a different branch. You can create a new issue [here](https://github.com/manishekhawat/device-type-capture/issues/new).
  - _The source of this project is written in JavaScript and TypeScript, not CoffeeScript. Please write your bug reports in JavaScript/TypeScript that can run in vanilla Node.js and browser_.
- Fork the [repo](https://github.com/manishekhawat/device-type-capture) _or_ for small documentation changes, navigate to the source on github and click the [Edit](https://github.com/blog/844-forking-with-the-edit-button) button.
- Follow the general coding style of the rest of the project:
  - 2 space tabs
  - no trailing whitespace
  - inline documentation for new methods, class members, etc.
  - 1 space between conditionals, no space before function parenthesis
    - `if (..) {`
    - `for (..) {`
    - `while (..) {`
    - `function(err) {`
- Follow semantic versioning and release guidelines: commit through `npm run commit` (git-cz) so semantic-release can version and publish automatically
- Write tests and make sure they pass.
- Write typings-tests if you modify the typescript-typings.

### Running the tests

- Use Node.js 22 or later.
- Run `npm install`. This also installs the Git hooks (lint with auto-fix on commit; type check and tests on push).
- `npm run build` builds the CommonJS and ES module outputs into `lib/`.
- `npm test` runs the unit tests; `npm run test:coverage` also enforces the coverage threshold.
- `npm run lint`, `npm run typecheck` and `npm run size` (bundle-size budget) run the same checks as CI. Code style is [neostandard](https://github.com/neostandard/neostandard); `npm run lint:fix` fixes most style issues.
- `npm run test:browser` runs the built package in real Chromium, Firefox and WebKit. Run `npm run build` and `npx playwright install chromium firefox webkit` first; set `BROWSERS=chromium` to test one engine.
- Commit with `npm run commit` (or a [Conventional Commits](https://www.conventionalcommits.org/) message by hand). semantic-release uses these messages to pick the next version and write the release notes, so `fix:` makes a patch release, `feat:` a minor release, and a `BREAKING CHANGE:` footer a major release.

### Documentation

To contribute to the documentation, just make your changes to the inline documentation of the appropriate source code in the master branch and submit a [pull request](https://help.github.com/articles/using-pull-requests/). You might also use the github [Edit](https://github.com/blog/844-forking-with-the-edit-button) button.

## Financial contributions

We are not accepting any financial contribution right now. Thank you for considering though.

## Credits

### Contributors

Thank you to all the people who have already contributed to @techbana, looking forward for more!
Your recognition would be added here and in readme.md as well. :)
