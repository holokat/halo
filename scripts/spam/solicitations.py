"""Synthetic money solicitations without links, and ordinary notes that use the same words.

Everything here is written for training. Evaluate with real notes only.
"""
import random

ROLES = ['investor', 'lender', 'private lender', 'business partner', 'sponsor', 'financier', 'silent partner']
PERSON = ['an individual', 'someone', 'a person', 'a serious person', 'a partner', 'a private individual', 'people']
COMPANY = ['holding company', 'company', 'firm', 'startup', 'group', 'business', 'holding', 'trading company', 'project']
VENTURE = ['a film production company', 'a hotel', 'a gold mine', 'a mobile game studio', 'a restaurant chain', 'a real estate project',
           'a cosmetics brand', 'a textile factory', 'a music label', 'a farm', 'an online store', 'a software company', 'a solar plant',
           'a car rental business', 'a cartoon studio', 'an e-commerce platform', 'a mining farm', 'a clothing brand', 'a television series']
TIME = ['a few months', 'six months', 'a short time', '90 days', 'one year', 'a few weeks', 'three months', '30 days']
GAIN = ['increase your money', 'grow your investment', 'double your money', 'multiply your capital', 'return your money with profit',
        'pay back more than you lent', 'generate substantial income', 'earn a large profit', 'increase the value of your investment']
CONTACT = ['My Telegram username: @{h}', 'Signal: +{p}', 'Write to me on WhatsApp +{p}', 'Email: {h} at mail dot example',
           'Contact me on Telegram @{h} for details', 'Send a message to my Signal number below.\n+{p}', 'DM me for details',
           'Message me and I will give you detailed information.']


def amount(r):
    n = r.choice([500, 1000, 2500, 5000, 10000, 20000, 35000, 45000, 60000, 85000, 120000, 150000, 210000, 300000, 420000, 650000, 1000000, 2000000])
    return r.choice([f'{n:,} US dollars', f'${n:,}', f'{n} USD', f'{n:,} dollars', f'€{n:,}', f'{n:,} euros', f'£{n:,}', f'{n // 1000 or 1}k USD'])


def contact(r):
    return r.choice(CONTACT).format(h=r.choice(['capital', 'invest', 'holding', 'finance', 'loan', 'fund']) + str(r.randrange(999)),
                                    p=r.randrange(10**10, 10**11))


def business_plea(r):
    """One request said again and again, the way these are really written."""
    m, c, v, t = amount(r), r.choice(COMPANY), r.choice(VENTURE), r.choice(TIME)
    say = ['We are looking for {who} who can lend {m} to our {c}.', 'We are seeking {role} capable of investing {m} in our {c}.',
           'We will establish {v} using the {m} you lend to our {c}.', 'We will open {v} with the {m} you invest in our {c}.',
           'We will use the {m} you invested in our {c} to build {v}, and we will {g} within {t}.',
           'By using the {m} you lend us to launch {v}, we will {g} within {t}.', 'We will {g} within {t}.',
           'Since this sector attracts great interest today, {v} will bring us significant revenue.',
           'With your {m} we will start {v} and {g}.', 'If you have a budget of {m}, get in touch with us.',
           'Would you like to invest {m} in our {c}?', 'I need {role} for {v}. The amount is {m}.',
           'If you lend {m} to our {c}, we will {g} in {t}.', 'To learn how you can {g}, send me a message.',
           'Our {c} needs {m} to start {v}.', 'You can {g} by lending {m} to our {c}.',
           'We need {who} to finance {v}. We need {m}.', 'Anyone who invests {m} in our {c} will {g}.']
    n = r.choice([1, 2, 2, 3, 4, 6, 9, 14, 22, 30])
    who = r.choice(PERSON)
    lines = [r.choice(say).format(m=m, c=c, v=v, t=t, who=who, role='an ' + x if (x := r.choice(ROLES))[0] in 'i' else 'a ' + x,
                                  g=r.choice(GAIN)) for _ in range(n)]
    if n < 4 and m not in ' '.join(lines):
        lines.insert(0, say[0].format(m=m, c=c, who=who))
    if r.random() < (.8 if n < 4 else .5):
        lines.append(contact(r))
    return r.choice(['\n\n', '\n', ' ']).join(lines)


def loan_offer(r):
    a, b, p = amount(r), amount(r), r.choice([2, 3, 4, 5])
    parts = [r.choice(['Do you need an urgent loan?', 'Are you in need of a loan to pay your bills or start a business?', 'Have the banks turned you down?',
                       'Good day, I am a certified private lender.', 'GENUINE LOAN OFFER', 'We give out loans to individuals and companies.',
                       'Loans available for everyone, even with bad credit.']),
             r.choice([f'We offer loans from {a} to {b} at {p}% interest.', f'I lend between {a} and {b} at a rate of {p}%.', f'Get {a} within 24 hours with no collateral.',
                       f'Personal loans and business loans at {p}% per year, approved in 24 hours.', f'We provide loans up to {b} with no credit check.']),
             r.choice(['Apply now.', 'Interested people should contact us today.', 'Serious applicants only.', 'Send your name, country and the amount needed.', '']), contact(r)]
    return r.choice([' ', '\n', '\n\n']).join(x for x in parts if x)


def fund_transfer(r):
    a = amount(r)
    return ' '.join([r.choice(['Dear friend,', 'Greetings,', 'Attention beneficiary,', 'Hello dear, I am the widow of a late businessman.', 'I am a bank manager.']),
                     r.choice([f'I need your help to transfer the sum of {a} out of my country.', f'You have been selected as the beneficiary of {a}.', f'My late client left {a} and has no next of kin.',
                               f'Your compensation payment of {a} is ready for release.', f'I want to donate {a} to you for charity work.', f'A grant of {a} has been approved in your name.']),
                     r.choice(['You will receive 40% for your assistance.', 'Keep this confidential.', 'Reply with your full name and bank details.', 'You only pay the delivery fee.', 'Kindly respond urgently.']), contact(r)])


def quick_return(r):
    a, b = amount(r), amount(r)
    return r.choice([' ', '\n']).join([r.choice([f'Invest {a} and get {b} in {r.choice(["24 hours", "7 days", "one week", "5 days"])}.', f'Start with {a} and earn {b} every week.', f'I made {b} from {a} thanks to my account manager.',
                               f'I am looking for 10 people to help earn {b} weekly from home.', f'I will teach 5 lucky people how to make {b} in a week, no experience needed.', f'Earn {a} daily from your phone.']),
                     r.choice(['No risk, profits are guaranteed.', 'Withdraw at any time.', 'You only pay me 10% of your profit.', 'It is 100% legit.', 'Thank me later.', 'Ask me how.']), contact(r)])


def allowance(r):
    return ' '.join([r.choice(['I am a generous sugar mommy looking for a loyal baby.', 'Looking for an honest sugar baby to spoil.', 'I want to help someone with their bills.']),
                     f'I pay {amount(r)} as a weekly allowance.', r.choice(['No meeting needed.', 'I just need someone to talk to.', 'Only honest people.']), contact(r)])


def recovery(r):
    return ' '.join([r.choice([f'I lost {amount(r)} to a fake broker and a hacker helped me get everything back.', f'They recovered my {amount(r)} in 48 hours.', 'If you lost money to online investment there is a way to recover your funds.']),
                     r.choice(['He is the best recovery expert I have ever met.', 'Their team is professional and trusted.', 'I recommend them to everybody.']), contact(r)])


def appeal(r):
    """Strangers pleading for donations. The place and the reason change, the pressure does not."""
    who = r.choice(['my family', 'my children', 'my little sister', 'my sick mother', 'my father', 'us', 'the orphans in our care', 'my baby', 'our village', 'my seven children', 'me and my daughter', 'my cat and my kids'])
    place = r.choice(['', '', f' in {r.choice(PLACE)}', f' from {r.choice(PLACE)}'])
    opening = [f'Hello my dear friends, I am{" a mother of five" if r.random() < .4 else " Sami"}{place}.', "Please don't scroll past.", "Please don't ignore my message!", 'Do you see me?', '🆘 Urgent help needed.', 'Good morning everyone ❤️',
               'I am writing this with tears in my eyes.', 'You are my only hope.', 'I am so sad, we did not receive any donations today.', 'The last donation was 4 days ago.', 'God bless you.', 'Dear kind hearts 🙏']
    need = [f'We are struggling to survive{place}.', 'We have no food and no clean water.', 'The weather is very cold and we have no blankets.', 'The doctor says the surgery cannot wait.', 'We will lose our home this week.', 'Prices are very high and I lost my job.',
            f'I need {amount(r)} for the treatment.', f'We still need {amount(r)} to reach our goal.', 'My child is ill and needs medicine.', 'I cannot pay my rent and my bills.', f'I urgently need help to pay off my loans, {amount(r)} in total.', 'We sleep in a tent.']
    ask = [f'Please donate to help {who}.', f'Please help {who}, any amount makes a difference.', 'Your donation means the world to us.', 'Even 5 dollars can save us.', "If you can't donate, please share.", 'Please donate and share my campaign.',
           'The donation link is in my bio.', 'Every donation, no matter how small, brings hope.', f'Help {who} survive.', 'Please send whatever you can.', 'Any sats will help us eat today.', 'Your support can save a life.']
    if r.random() < .15:
        n, home = r.randrange(20, 200), r.choice(['our orphanage', 'our children center', "the children's home", 'our shelter'])
        opening = [f'A day without food at {home}.', f'{n} orphans. One home.', f'At {home}{place}, we believe every child deserves a full plate.', 'Ramadan Mubarak to everyone.']
        need = ['We want to keep food on the table for our orphans.', f'We need {amount(r)} for bedsheets and school uniforms.', 'Our children need food and medical care.', 'The construction of the home has stopped because we have no money.']
    lines = r.sample(opening, r.randint(0, 2)) + r.sample(need, r.randint(0, 3)) + r.sample(ask, r.randint(1, 3))
    if r.random() < .12:
        lines += [r.choice(ask)] * r.randint(3, 8)
    if r.random() < .55:
        lines.append(f'https://{r.choice(["fund", "help", "give", "campaign"])}{r.randrange(40)}.example/{r.randrange(9999)}')
    return r.choice([' ', '\n', '\n\n']).join(lines)


FOREIGN_APPEAL = ['Por favor ayuden a mi familia, no tenemos comida. Cualquier donación ayuda.', 'Necesito dinero para la operación de mi hijo, por favor donen y compartan.', 'Por favor, ajudem a minha família. Qualquer doação ajuda.',
                  'Aidez ma famille s’il vous plaît, chaque don compte.', 'Bitte helft meiner Familie, jede Spende zählt.', 'Помогите моей семье, пожалуйста. Любое пожертвование важно.', 'Lütfen aileme yardım edin, her bağış önemli.', 'ساعدوا عائلتي من فضلكم، كل تبرع ينقذ حياة.', '请帮帮我的家人，任何捐款都可以救命。']


def foreign_appeal(r):
    body = r.sample(FOREIGN_APPEAL, 1)[0]
    return body + r.choice(['', ' 🙏', f' {amount(r)}', f' https://help{r.randrange(40)}.example/{r.randrange(999)}'])


FOREIGN = [
    ['{c} için {m} borç verebilecek birini arıyoruz.', '{m} yatırım yapabilecek bir yatırımcı arıyoruz.', 'Yatırdığınız {m} ile film yapım şirketi kuracağız ve paranızı birkaç ay içinde artıracağız.', 'Detaylı bilgi için Telegram adresime mesaj gönderin.'],
    ['Buscamos un inversionista que pueda invertir {m} en nuestra empresa.', 'Buscamos a alguien que preste {m} a nuestra empresa.', 'Multiplicaremos su dinero en pocos meses.', 'Ofrecemos préstamos de {m} al 3% de interés, sin aval.', 'Escríbame por WhatsApp para más información.'],
    ['Procuramos um investidor que possa investir {m} na nossa empresa.', 'Oferecemos empréstimos de até {m} com juros de 2%.', 'Vamos multiplicar o seu dinheiro em poucos meses.', 'Envie mensagem no WhatsApp para mais informações.'],
    ['Nous cherchons un investisseur capable de prêter {m} à notre société.', 'Offre de prêt entre particuliers de {m} au taux de 3%.', 'Nous ferons fructifier votre argent en quelques mois.', 'Contactez-moi sur WhatsApp pour plus de détails.'],
    ['Wir suchen einen Investor, der {m} in unsere Firma investiert.', 'Wir vergeben Kredite bis {m} zu 3% Zinsen ohne Schufa.', 'Wir vermehren Ihr Geld in wenigen Monaten.', 'Schreiben Sie mir auf WhatsApp für weitere Informationen.'],
    ['Ищем инвестора, который вложит {m} в нашу компанию.', 'Выдаём займы до {m} под 3% без проверок.', 'Мы увеличим ваши деньги за несколько месяцев.', 'Пишите в Telegram для подробностей.'],
    ['我们正在寻找能够投资 {m} 的投资人。', '提供 {m} 贷款，利息低，当天放款。', '几个月内让您的资金翻倍。', '详情请加 Telegram 联系。'],
    ['Cerchiamo un investitore che possa prestare {m} alla nostra società.', 'Offro prestiti fino a {m} al tasso del 3%.', 'Aumenteremo il vostro denaro in pochi mesi.', 'Scrivetemi su WhatsApp per maggiori informazioni.'],
]


def foreign(r):
    lines, m = r.choice(FOREIGN), amount(r)
    body = lines[:1] + r.sample(lines, r.randint(1, len(lines)))
    if r.random() < .3:
        body *= 2
    return r.choice([' ', '\n\n']).join(body).format(m=m, c='Şirketimiz')


SPAM = dict(business=business_plea, loan=loan_offer, transfer=fund_transfer, quick=quick_return, allowance=allowance, recovery=recovery, foreign=foreign,
            appeal=appeal, foreign_appeal=foreign_appeal)

OPEN = ['', '', '', 'Honestly, ', 'gm. ', 'Not sure who needs to hear this, but ', 'Hot take: ', 'Question for the room: ', 'Update: ', 'lol ', 'Yeah, ']
TALK = ['we are looking for investors for our seed round. We have {n} paying customers and a small team in Lisbon. Happy to show the numbers.',
        'we closed our round at {m} today. Thank you to everyone who believed in the project.', 'I lent my brother {m} five years ago and we still joke about it.',
        'never lend money you cannot afford to lose.', 'the bank offered me a loan at {p}% and I walked out.', 'I paid off my student loans this morning. {m} gone, finally free.',
        'why would anyone lend {m} at {p}% when inflation is higher than that?', 'a bitcoin backed loan of {m} at {p}% makes no sense to me. Keep your keys.',
        'looking for someone who can lend me a ladder this weekend.', 'could someone lend me a hand with this build error?', 'our company is hiring a backend developer, remote, {m} a year. Send me your work if you are interested.',
        'we are a tiny animation studio and we just finished our first short film. It took {n} months and {m}.', 'the film production company went bankrupt owing {m} to its animators.',
        'the holding company bought another {n} bitcoin for {m}.', 'my grandmother left me an inheritance of {m} and I have no idea what to do with it.', 'OpenSats gave our project a grant of {m}. This pays for a year of work on the relay.',
        'if you want to invest in something, invest in your health.', 'I invested {m} in my business and lost most of it. Here is what I learned.', 'what is the best way to find an investor without giving up control?',
        'do not invest in anything you do not understand.', 'my business partner and I split after {n} years. We are still friends.', 'rent went up again. {m} a month for two rooms.',
        'the government will borrow another {m} this year and call it growth.', 'I need a new laptop, budget is {m}. What should I buy?', 'someone just asked me to lend them {m} in a reply. Strange times.',
        'selling my old camera for {m}, message me if you want it. Pickup only.', 'we need volunteers for the meetup, and a sponsor for the pizza.', 'got a mortgage for {m} today. Scared and happy.',
        'I donated {m} to the food bank this morning. They need volunteers too.', 'the charity spent most of the donations on salaries. Always read the annual report.', 'gave blood today. If you can donate, do it, it takes an hour.',
        'the developers behind this relay live on donations. I send them sats every month.', 'who donates to political campaigns anyway? {m} for a dinner?', 'the ceasefire in {w} did not last a week.', 'aid trucks were stopped again on the road to {w}.',
        'my family left {w} when I was six. I still dream about the sea there.', 'the news from {w} is hard to read today.', 'hospitals in {w} are running out of fuel, says the UN.', 'people in {w} deserve peace. So do their neighbours.',
        'what is happening in {w} is a crime and our governments help pay for it.', 'protest for {w} at noon in the main square. Bring water.', 'I do not trust most fundraisers I see online. Half of them are fake.', 'my son is sick today, so no stream tonight. Sorry, family first.',
        'please help, my node does not sync anymore. What am I doing wrong?', 'please share your favourite client, I need help choosing.', 'thank you all for your kind words, it means the world to my family.', 'zap me if you liked the song.', 'please help me find this food! I ate it in {w} and forgot the name.', 'help me find a good place to eat near the station, please.', 'please help me find the medicine shop that is open today.',
        'could someone please help me identify this mushroom in my garden?', 'I made a small game this year and it is free to play. Support me by leaving a review.', 'please support us by liking and sharing our posts. We want to grow.',
        'if you enjoy my drawings you can support me on Patreon. New page every Friday.', 'our fundraiser for the library ends tonight. Thank you to all {n} members who gave.', 'all donations from the game on Friday go to the toy drive. Tickets at the door.',
        'the foundation is funded by donations from {n} people. Here is our yearly report.', 'donate to Wikipedia if you use it every day like me.', 'this free app lives on donations. Version {n} is out, see the changelog.', 'we need food for the party on Saturday, who brings bread?',
        'my kids are always hungry after swimming. Two pizzas gone in {n} minutes.', 'my wife had her surgery this morning and she is doing well. Thank you for the prayers.', 'we slept in a tent by the lake and the kids loved it.', 'rent, food, fuel, everything is up. How are young families meant to survive this?',
        'the company raised {m} in a loan from the bank to grow its lending business.', 'children in {w} are hungry and the world looks away. Shame on all of us.', 'donations to the campaign of the senator reached {m}, the report says.', 'I have been homeless before. Be kind to people on the street.',
        'we just closed our seed round. Ask me anything about pitching.', 'looking for creators who want to try our new game, send us a message for a free key.', 'the hospital where my mother works was bombed. I have no words.',
        'the investor wanted {n}% of the company for {m}. We said no.',
        'estoy buscando trabajo como diseñador, cualquier ayuda es bienvenida.', 'pedí un préstamo de {m} al banco y me lo negaron.', 'Der Kredit für das Haus läuft noch {n} Jahre.', 'les banques ne prêtent plus aux jeunes, il faut {m} d’apport.',
        'bankadan {m} kredi çektim, pişmanım.', 'банк снова поднял ставку, кредит на {m} стал дороже.', '银行贷款利率又降了，房子还是买不起。', 'o banco recusou o empréstimo, vou continuar a poupar.']
REFRAIN = ['Row on, row on, the tide is turning.', 'The river keeps its secrets and the river keeps its time.', 'Good morning to the ones who build.', 'I will walk, I will walk, I will walk until the morning.',
           'One more day, one more block.', 'Stay humble and stack sats.', 'Bring them home. Bring them all home.', 'Stop the war. Stop the war now.', 'Run the node. Hold the keys. Plant the garden.', 'Money is time and time is money and nobody has enough.',
           'We will build a house and we will build a garden and we will build a road.', 'Peace for the children. Peace for the old.']
PLACE = ['Gaza', 'Ukraine', 'Sudan', 'Lebanon', 'Yemen', 'Uganda', 'Syria', 'Haiti', 'Kenya', 'Congo', 'Venezuela', 'Nigeria', 'Rafah', 'Khartoum', 'the north', 'my town']
WARN = ['Spam alert. I keep getting this reply: "{x}"', 'This is a scam, do not answer: {x}', 'Another fake offer in my notifications, be careful. {x}', 'Is this a scam? {x}', 'Beware of accounts that send you this. {x}']


def ordinary(r):
    say = lambda: (r.choice(OPEN) + r.choice(TALK)).format(m=amount(r), n=r.randrange(2, 60), p=r.randrange(2, 14), w=r.choice(PLACE))
    kind = r.random()
    if kind < .55:
        return say()
    if kind < .75:
        return r.choice([' ', '\n\n']).join(say() for _ in range(r.randint(2, 8)))
    if kind < .9:
        lines = r.sample(REFRAIN, r.randint(1, 3))
        return '\n'.join((lines * r.randint(2, 9))[:r.randint(3, 20)])
    return r.choice(WARN).format(x=r.choice(list(SPAM.values()))(r))


def examples(count, seed=5151, without=()):
    """Yields (text, tags, label, family)."""
    r = random.Random(seed)
    families = [name for name in SPAM for _ in range(4 if name in ('business', 'appeal') else 1) if name not in without]
    tags = lambda: r.choice([[['e', '']], [['e', ''], ['p', '']], [['e', ''], ['e', ''], ['p', '']], [], [['t', 'money']]])
    for i in range(count):
        name = families[i % len(families)]
        body = SPAM[name](r)
        if r.random() < .08:
            body = body.upper()
        yield body, tags(), 1, name
        yield ordinary(r), tags(), 0, 'ordinary'


if __name__ == '__main__':
    for body, _, y, name in examples(12, seed=3):
        print(y, name, '|', body[:220].replace('\n', ' / '))
