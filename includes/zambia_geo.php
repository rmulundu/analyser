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

function sampleG7Csv(string $schoolName = 'YOUR SCHOOL NAME', string $schoolCenterCode = '20411'): string
{
    $safeName = trim(str_replace([',', "\r", "\n"], ' ', $schoolName)) ?: 'YOUR SCHOOL NAME';
    $safeCode = preg_replace('/[^a-zA-Z0-9_-]/', '', trim($schoolCenterCode)) ?: 'CENTER';

    return implode("\n", [
        "school Name,{$safeName},,,,,,,,,,,,",
        'code,Exam Num.,Name,Sex,Engl,SS,Maths,IS,ZL,SP1,SP2,/T1 S,/T2 Sco,re,Division',
        "{$safeCode},SAMPLE-001,SAMPLE LEARNER 001,F,136,136,129,120,140,135,127,542,262,804,ONE",
        "{$safeCode},SAMPLE-002,SAMPLE LEARNER 002,M,108,113,106,109,112,106,105,442,211,653,TWO",
        "{$safeCode},SAMPLE-003,SAMPLE LEARNER 003,F,85,90,74,82,91,84,79,348,163,511,FOUR",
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
