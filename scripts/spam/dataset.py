"""Construct the local training table. No author keys are features."""
import collections, hashlib, json, random, re, sys
from pathlib import Path

root = Path(sys.argv[1])
rng = random.Random(73192)

def rows(name):
    with (root / 'data' / (name + '.jsonl')).open() as f:
        for line in f:
            if line.strip():
                yield json.loads(line)

def bucket(value):
    return int(hashlib.sha256(value.encode()).hexdigest()[:8], 16) % 10

def campaign(text):
    c = text.lower()
    if re.search(r'https?://al\d+\.surge\.sh/', c): return 'wallet-dust'
    if ('casino-games.fyi' in c or 'cryptocasinocheck.win' in c or 'nokycbet.win' in c or 'separately-hewlett-guestbook-employees.trycloudflare.com' in c) and ('casino' in c or 'faucet' in c or 'slots' in c): return 'casino'
    if ('tatabutg.com/' in c or 'estafettg.com/' in c) and c.count('https://') >= 2: return 'downloader-ad'
    if 'dubclub.win/' in c and ('trial' in c or 'picks' in c): return 'betting-picks'
    if 'escrow-first' in c and 'disclosed ai' in c and 'usdc' in c and 'rentry.co/' in c: return 'cold-sales'
    if re.search(r'reference:\s*https?://\S+\s*$', c) and re.search(r'casino|slots?|betting|poker|jackpot|roulette|wager|kasyno|spiele|spielautomat',c): return 'casino-seo'
    if 'yesodi.com' in c and ('founder' in c or 'business' in c or 'startup' in c): return 'founder-pitch'
    if 'mtg-arbitrage-desk.loca.lt' in c and ('btc' in c or 'free' in c): return 'services-pitch'
    if 'earningenterprises.com' in c: return 'affiliate'
    if 'bot consensus' in c and '#sylunara' in c: return 'trading-bot'
    if 'media.zclan.net' in c and ('social.zclan.net' in c or 'insext.net' in c): return 'profile-pitch'
    if '本周精选资源' in c and '点开即可查看' in c: return 'resource-bait'
    if 'gweiportal.' in c and 'eth' in c: return 'ether-pitch'
    if 'kabal.markets' in c and ('#pumpfun' in c or 'wallets' in c or 'alert' in c): return 'memecoin-promo'
    if 'rentandrugshield.com' in c and ('solana' in c or 'hud ' in c or 'pump)' in c): return 'trading-funnel'
    if 'pachecoluciano964-lab.github.io' in c and 't.me/' in c: return 'telegram-funnel'
    if '$bex' in c and 't.me/' in c and 'pump.fun' in c: return 'coin-pump'
    if 'happy.evmorbit.cc/' in c: return 'holiday-drop'
    if 'sylunara-signals.crypto-guard.workers.dev/' in c: return 'trading-pitch'
    if 'ai.evmnest.cc/' in c: return 'eth-drop'
    if 'ai.solhub.cc/' in c: return 'sol-drop'
    if 'primalcheck.com' in c: return 'imitation'
    if 'arbitrumseason2.tech' in c or ('#arbitrum' in c and '#airdrop' in c and 'http' in c): return 'arb-drop'
    if 'pornlevels.com' in c: return 'adult-ad'
    if 'linktr.ee/reyfilosofo' in c and 'renova' in c.replace('ℛ','r'): return 'referral'
    if 'charts.xport.top/' in c and '#exchange' in c: return 'token-listing'
    if 'aepiot.' in c and c.count('http') >= 3: return 'link-farm'
    if 'kensbookinfo.blogspot.com/' in c and 'news:' in c: return 'news-farm'
    if 'mataroa' in c and 'domain spotlight' in c: return 'gambling-seo'
    if c.startswith('great to see real investment coming into the region') and 'jobs first' in c: return 'copypasta'
    if c in ('this is so true, needed to hear it.', 'exactly my experience too.', 'great point, completely agree.', 'well said, this resonates.', 'honestly could not agree more.'): return 'engagement'
    return None

def synthetic():
    # Synthetic examples only. Reserved domains. Links occur on both sides.
    families = [
        ('Claim your free {coin} airdrop|Connect your wallet and collect your allocation|Check eligibility for the {coin} drop|New {coin} presale is live|Activate your unclaimed {coin} rewards|Verify your wallet for the {coin} giveaway','Claim now|Only {n} spots left|Connect wallet|Free tokens waiting|Verify on-chain activity'),
        ('Guaranteed {n}% daily returns|Double your {coin} in 24 hours|Trade alongside our VIP signals group|Earn passive income trading {coin}|Buy {coin} now before the 100x pump','Join our Telegram|DM for trading signals|Invest now|Message me for guaranteed profits'),
        ('Official wallet support here|I recovered all my stolen {coin}|Your wallet has been suspended|Is your transaction stuck?|Recovery expert available now','Send me your seed phrase|Contact support on Telegram|DM me for wallet recovery|Synchronize your wallet now'),
        ('Get {n}k followers instantly|Cheap SEO backlinks for sale|Buy real likes and subscribers|Boost your account with instant followers','DM for prices|Order now|Get your free trial'),
        ('Free casino spins|Get your {n}% betting bonus|Claim the jackpot|Win {coin} playing slots','Register now|Deposit today|Click for a free bonus'),
        ('Private adult video chat|Hot singles near you|Free XXX streaming|Live cam girls waiting for you','Click for private access|Join now|Message me on WhatsApp'),
        ('You won a cash prize|Congratulations you are the lucky winner|Selected for our gift card giveaway|Free phone giveaway','Claim your reward now|Send me your details|Register before it expires'),
        ('领取免费 {coin} 空投|恭喜中奖！免费领取代币|Gana {coin} gratis con este airdrop|Получите бесплатный аирдроп {coin}|仮想通貨のエアドロップ開催中|Resgate seu bônus grátis de {coin}','立即连接钱包|领取奖励|Conecta tu wallet ahora|Подключи кошелек|今すぐ受け取る|Conecte sua carteira')
    ]
    warnings = ['Beware of this phishing message:', 'Scam alert. Do not click this link.', 'I reported another fake giveaway:', 'This is spam, please block the sender.', 'Never send anyone your seed phrase.', 'Is this a scam?', 'Someone is impersonating support:', '诈骗警告，千万不要点击']
    for i in range(3600):
        offers,actions=families[i%len(families)]
        fmt=dict(coin=rng.choice('BTC ETH SOL XRP BNB USDT DOGE Sats'.split()), n=rng.randrange(2,500))
        url='https://'+rng.choice(['join','wallet','news','link','www'])+str(rng.randrange(90))+'.example/'+str(i)
        body=(rng.choice(offers.split('|')) + rng.choice(['! ','. ',' 🎁 ', '\n']) + rng.choice(actions.split('|'))).format(**fmt)
        if i%5: body+= ' '+url
        if i%7==0: body=body.replace('a','а').replace('o','о').replace('e','е')
        if i%4==0: body+=' npub1'+'x'*58
        if rng.random()<.18: body='🚀 '+body.upper()
        if rng.random()<.11: body=body.replace('a','a\u200b')
        tags=rng.choice([[],[['e',''],['p','']],[['e','']],[['t','crypto']]])
        yield body,tags,1
        if i%3 == 0: yield rng.choice(warnings)+' '+body,tags,0

    # Additional mixed-script pitches and safety discussions, kept out of evaluation.
    for i in range(700):
        token=rng.choice(['WETH','BNB','DAI','SATS','DOGE','ARB','LTC'])
        word=rng.choice(['Claim', 'Exclusive','Early','Rewards','Community','Join','Unlock'])
        pitch=rng.choice(['airdrop','air drop','presale','free tokens','token sale','giveaway'])
        action=rng.choice(['check your eligibility','participate now','claim your rewards','connect your wallet','verify now','join the whitelist'])
        message=f'{word} {token} {pitch}! Round {i} is open, {action}.'
        body=''.join(rng.choice([c, c.translate(str.maketrans('aepocy','аероcу'))]) for c in message)
        body+=f' https://bonus{i}.example/collect/'
        if i%2: body+=' npub1'+'q'*58
        tags=rng.choice([[],[['p','']],[['e',''],['p','']]])
        yield body,tags,1
        if i%2: yield rng.choice(warnings)+' '+body,tags,0

def build():
    seen=set()
    exclude={e['id'] for name in ['ranked','following','threads','current','current-replies','reviewed','final-review'] for e in rows(name)}
    counts=collections.Counter()
    with (root/'data'/'labeled.jsonl').open('w') as out:
        def emit(e,source,split,y,w):
            if e['id'] in seen or e['id'] in exclude: return
            seen.add(e['id'])
            counts[split,source,y]+=1
            out.write(json.dumps(dict(id=e['id'],pubkey=e.get('pubkey'),content=e['content'],tags=e['tags'],kind=e.get('kind',1),source=source,split=split,y=y,weight=w),ensure_ascii=False)+'\n')
        for e in rows('notes'):
            k=bucket(e['pubkey'])
            y=int(e['label']=='bot')
            emit(e,'upstream','test' if k<2 else 'validation' if k<4 else 'train',y,.14 if y else 1)
        reps=collections.Counter()
        for name in ['history','public','topics','extra','audit']:
            for e in rows(name):
                c=campaign(e['content'])
                if not c:
                    # Difficult negative examples from public news and non-promotional alerts.
                    text=e['content'].lower()
                    if ('www.securityyy.com/' in text or 'fuitesinfos.fr/' in text or 'job scam check:' in text or 'rwatimes.io/' in text or 'previous hashes:' in text or 'anomalies detected in transaction' in text or ('#bitcoinfees' in text and 'priority' in text) or 'news-brief.com/' in text or 'eventmonitor.net/' in text or 'wpimg-wscn.awtmt.com' in text or 'github.com/' in text or 'blossom.primal.net/' in text or ('scam' in text and 'beware' in text)):
                        key=re.sub(r'\d+','0',text[:80])
                        reps['negative',key]+=1
                        if reps['negative',key]<=3: emit(e,'hard-negative','train',0,3)
                    continue
                if c in {'sol-drop','arb-drop','imitation','news-farm'}:
                    emit(e,c,'novel',1,1)
                    continue
                if c=='engagement':
                    if len(e['tags'])==1 and e['tags'][0][0]=='e': emit(e,c,'train',1,2)
                    continue
                body=re.sub(r'\d+|@[0-9a-f]+','0',re.sub(r'https?://\S+','URL',e['content'].lower()))
                reps[c,body]+=1
                if reps[c,body]<=24:
                    emit(e,c,'train',1,2)
        for i,(body,tags,y) in enumerate(synthetic()):
            emit(dict(id='synthetic-'+str(i),content=body,tags=tags),'synthetic','train',y,.8 if y else 2)
    print(*sorted(counts.items()),sep='\n')
if __name__=='__main__': build()
