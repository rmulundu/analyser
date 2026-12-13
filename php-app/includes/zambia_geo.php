<?php
declare(strict_types=1);

const ZAMBIA_PROVINCES = [
    'Central' => [
        'Chibombo', 'Chisamba', 'Chitambo', 'Kabwe', 'Kapiri Mposhi', 'Luano',
        'Mkushi', 'Mumbwa', 'Ngabwe', 'Serenje', 'Shibuyunji',
    ],
    'Copperbelt' => [
        'Chililabombwe', 'Chingola', 'Kalulushi', 'Kitwe', 'Luanshya',
        'Lufwanyama', 'Masaiti', 'Mpongwe', 'Mufulira', 'Ndola',
    ],
    'Eastern' => [
        'Chadiza', 'Chama', 'Chasefu', 'Chipangali', 'Chipata', 'Kasenengwa',
        'Katete', 'Lumezi', 'Lundazi', 'Lusangazi', 'Mambwe', 'Nyimba',
        'Petauke', 'Sinda', 'Vubwi',
    ],
    'Luapula' => [
        'Chembe', 'Chiengi', 'Chifunabuli', 'Chipili', 'Kawambwa', 'Lunga',
        'Mansa', 'Milenge', 'Mwansabombwe', 'Mwense', 'Nchelenge', 'Samfya',
    ],
    'Lusaka' => [
        'Chilanga', 'Chongwe', 'Kafue', 'Luangwa', 'Lusaka', 'Rufunsa',
    ],
    'Muchinga' => [
        'Chinsali', 'Isoka', 'Kanchibiya', 'Lavushimanda', 'Mafinga',
        'Mpika', 'Nakonde', 'Shiwangandu',
    ],
    'Northern' => [
        'Chilubi', 'Kaputa', 'Kasama', 'Lunte', 'Lupososhi', 'Luwingu',
        'Mbala', 'Mporokoso', 'Mpulungu', 'Mungwi', 'Nsama', 'Senga Hill',
    ],
    'North-Western' => [
        'Chavuma', 'Ikelenge', 'Kabompo', 'Kalumbila', 'Kasempa', 'Manyinga',
        'Mufumbwe', 'Mushindamo', 'Mwinilunga', 'Solwezi', 'Zambezi',
    ],
    'Southern' => [
        'Chikankata', 'Chirundu', 'Choma', 'Gwembe', 'Itezhi-Tezhi', 'Kalomo',
        'Kazungula', 'Livingstone', 'Mazabuka', 'Monze', 'Namwala', 'Pemba',
        'Siavonga', 'Sinazongwe', 'Zimba',
    ],
    'Western' => [
        'Kalabo', 'Kaoma', 'Limulunga', 'Luampa', 'Lukulu', 'Mitete', 'Mongu',
        'Mulobezi', 'Mwandi', 'Nalolo', 'Nkeyema', 'Senanga', 'Sesheke',
        'Shangombo', 'Sikongo', 'Sioma',
    ],
];

function provinceNames(): array
{
    return array_keys(ZAMBIA_PROVINCES);
}

function buildG7TemplateCsv(string $schoolName = 'YOUR SCHOOL NAME', string $centerCode = '20411'): string
{
    $safeName = trim(str_replace(',', ' ', $schoolName)) ?: 'YOUR SCHOOL NAME';
    $safeCode = trim(str_replace(',', '', $centerCode)) ?: '20411';

    return implode("\n", [
        "school Name,{$safeName},,,,,,,,,,,,",
        'code,Exam Num.,Name,Sex,Engl,SS,Maths,IS,ZL,SP1,SP2,/T1 S,/T2 Sco,re,Division',
        "{$safeCode},250{$safeCode}0001,BANDA DOROTHY,F,136,136,129,120,140,135,127,542,262,804,ONE",
        "{$safeCode},250{$safeCode}0002,PHIRI KELVIN,M,108,113,106,109,112,106,105,442,211,653,TWO",
        "{$safeCode},250{$safeCode}0003,REPLACE WITH LEARNER NAME,F,,,,,,,,,,,",
    ]);
}

function buildG12TemplateCsv(): string
{
    return implode("\n", [
        'Exam Num.,Name,Sex,English,Mathematics D,Biology,Chemistry,Physics,Civic Education,Geography,History',
        '250101001,MUTALE MWILA,F,78,64,72,68,65,81,74,76',
        '250101002,BANDA CHRIS,M,62,71,59,66,70,68,75,72',
        '250101003,REPLACE WITH LEARNER NAME,F,,,,,,,,',
    ]);
}

function sampleG7Csv(): string
{
    return implode("\n", [
        'school Name,Mansa Central Primary School,,,,,,,,,,,,',
        'code,Exam Num.,Name,Sex,Engl,SS,Maths,IS,ZL,SP1,SP2,/T1 S,/T2 Sco,re,Division',
        '20411,250204110041,BANDA DOROTHY,F,136,136,129,120,140,135,127,542,262,804,ONE',
        '20411,250204110038,MAMBWE JANET,F,136,136,133,133,138,135,114,551,249,800,ONE',
        '20360,250203600016,CHITUPA BELINAH,F,134,129,133,130,129,135,134,530,269,799,ONE',
        '21017,250210170007,MWEWA MBULWE GRACIOUS,F,134,123,122,128,133,135,143,520,278,798,ONE',
        '20411,250204110017,KABWE SHARON,F,126,138,135,123,135,126,127,541,253,794,ONE',
        '20411,250204110021,SAISHA MWEWA,F,124,134,125,121,139,135,122,533,257,790,ONE',
        '20085,250200850121,NAMUKULWA JOYCE,F,128,125,128,128,131,129,143,515,272,787,ONE',
        '20411,250204110035,HAKASONDA LUTANGALO,M,132,132,125,123,134,129,122,535,251,786,ONE',
        '20432,250204320022,NAMATE ISABELLA,F,128,124,119,131,106,139,127,518,266,784,ONE',
        '20411,250204110065,MWAPE SHALOM CHIMWEMWE,M,134,134,131,124,135,131,114,538,245,783,ONE',
        '20411,250204110066,MULENGA KELVIN,M,112,110,108,104,111,109,107,445,216,661,TWO',
        '20411,250204110067,PHIRI CHISOMO,M,108,113,106,109,112,106,105,442,211,653,TWO',
        '20411,250204110068,TEMBO GRACE,F,107,109,105,103,110,108,104,431,212,643,TWO',
        '20411,250204110069,ZULU MARTHA,F,102,101,100,99,103,101,99,406,200,606,THREE',
        '20411,250204110070,CHANDA JOSEPH,M,101,99,104,98,100,99,97,404,196,600,THREE',
        '20411,250204110071,MWANZA PETER,M,92,88,78,84,95,86,80,359,166,525,FOUR',
        '20411,250204110072,LUNGU ESTHER,F,85,90,74,82,91,84,79,348,163,511,FOUR',
        '20411,250204110073,MUSONDA BRIAN,M,44,52,38,45,51,42,40,192,82,274,FAIL',
    ]);
}

function sampleG12Csv(): string
{
    return implode("\n", [
        'Exam Num.,Name,Sex,English,Mathematics D,Biology,Chemistry,Physics,Civic Education,Geography,History',
        '250101001,MUTALE MWILA,F,78,64,72,68,65,81,74,76',
        '250101002,BANDA CHRIS,M,62,71,59,66,70,68,75,72',
        '250101003,PHIRI NATASHA,F,84,58,69,73,61,85,71,79',
        '250101004,CHILUFYA DERRICK,M,55,48,52,58,60,64,67,61',
        '250101005,MWABA RUTH,F,71,52,63,61,55,77,69,73',
        '250101006,KASONDE EMMANUEL,M,49,39,44,47,51,58,62,54',
        '250101007,NGOMA PRISCILLA,F,66,44,58,54,49,74,64,68',
        '250101008,SIKAZWE DAVID,M,41,31,38,42,40,48,52,46',
        '250101009,CHISHIMBA FAITH,F,58,41,49,51,45,66,59,62',
        '250101010,KALUNGA PATRICK,M,35,28,33,36,34,42,39,37',
    ]);
}
