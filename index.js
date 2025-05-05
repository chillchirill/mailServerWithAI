const fs = require('fs');
const { SMTPServer } = require('smtp-server');
const { simpleParser } = require('mailparser');

// get TLS/SSL
const options = {
    key: fs.readFileSync('/etc/letsencrypt/live/mail.mailai.click/privkey.pem'),
    cert: fs.readFileSync('/etc/letsencrypt/live/mail.mailai.click/fullchain.pem')
};

// creating SMTP server
const server = new SMTPServer({
    secure: true,
    key: options.key,
    cert: options.cert,
    authOptional: true,
    onData(stream, session, callback) {
        simpleParser(stream)
            .then(parsed => {
                console.log(parsed);
                // console.log(`Від: ${parsed.from?.text}`);
                // console.log(`Тема: ${parsed.subject}`);
                // console.log(`Тіло: ${parsed.text}`);
                callback();
            })
            .catch(err => {
                console.error('error processing letter VERY BAD:', err);
                callback(err);
            });
    }
});

// start 465 (SMTPS)
server.listen(2465, () => {
    console.log('SMTP server on port 465 with TLS');
});