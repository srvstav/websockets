import http from 'node:http';
import fs from 'node:fs/promises';
import WebSocket, { WebSocketServer } from 'ws';
import {redisPublish, redisSubscribe} from './connection.js'
const PORT = process.env.PORT ?? 9000;
const REDIS_CHANNEL = 'ws-messages';

const httpServer = http.createServer(async function(req,res){
    try {
        const page = await fs.readFile(new URL('./index.html', import.meta.url));
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
        res.end(page);
    } catch (error) {
        console.error('Could not read index.html', error);
        res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end('Chat page unavailable');
    }
});

const wss = new WebSocketServer({ server: httpServer });

redisSubscribe.subscribe(REDIS_CHANNEL);
redisSubscribe.on('message', (channel, message) => {
    if(channel == REDIS_CHANNEL){
        //broadcast the message to all of your connected clients..
        wss.clients.forEach((client) => {
            if (client.readyState === WebSocket.OPEN) client.send(message.toString());
        });
    }
});

wss.on('connection', (websocket) => {
    console.log('Websocket Connection...');
    websocket.on('message', async (data) => {
        console.log('ws message recv.', data.toString());

        // //broadcast the message to all the clients connected..
        // wss.clients.forEach((client) => {
        //     client.send(data.toString());
        // });

        //RELAY THE MESSAGE TO THE BROKER...
        console.log(`Relaying message to Redis server...`);
        await redisPublish.publish(REDIS_CHANNEL, data.toString());
    });
});
httpServer.listen(PORT, () => console.log(`http://localhost:${PORT}`));